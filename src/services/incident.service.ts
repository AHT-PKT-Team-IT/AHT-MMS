import type { IncidentStatus, Prisma } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { AppError } from "@/lib/api";
import { can } from "@/lib/rbac";
import type { SessionUser } from "@/lib/auth";
import type { incidentCreateSchema, incidentUpdateSchema } from "@/validations";
import { writeAudit } from "./audit.service";
import { notifyUsers } from "./notification.service";
import { createWorkOrder } from "./workorder.service";

type IncCreate = z.infer<typeof incidentCreateSchema>;
type IncUpdate = z.infer<typeof incidentUpdateSchema>;

export async function createIncident(input: IncCreate, user: SessionUser, ip?: string) {
  return prisma.$transaction(async (tx) => {
    const eq = await tx.equipment.findUnique({ where: { id: input.equipmentId } });
    if (!eq || eq.status === "Retired") throw new AppError(422, "Thiết bị không tồn tại hoặc đã ngừng sử dụng.");
    const created = await tx.incident.create({
      data: {
        code: `TMP-${crypto.randomUUID()}`,
        equipmentId: input.equipmentId,
        reportedById: user.id,
        title: input.title,
        description: input.description,
        priority: input.priority,
        occurredAt: input.occurredAt ? new Date(input.occurredAt) : new Date(),
      },
    });
    const inc = await tx.incident.update({
      where: { id: created.id },
      data: { code: `INC-${new Date().getUTCFullYear()}-${String(created.id).padStart(6, "0")}` },
    });
    await writeAudit({ userId: user.id, action: "CREATE", entityName: "Incident", entityId: inc.id, after: inc, ipAddress: ip }, tx);

    // Incident High/Critical: báo Manager ngay (quy trình escalation chi tiết cần chốt – mục 14.3 #4)
    if (inc.priority === "Critical" || inc.priority === "High") {
      const managers = await tx.user.findMany({ where: { isActive: true, role: { name: "Manager" } }, select: { id: true } });
      await notifyUsers(tx, managers.map((m) => m.id), {
        type: "IncidentCritical",
        title: `Sự cố ${inc.priority}: ${inc.code}`,
        message: `${eq.code} – ${inc.title}`,
        referenceType: "Incident",
        referenceId: inc.id,
        dedupeBase: `inc:${inc.id}:created`,
      });
    }
    return inc;
  });
}

export async function listIncidents(params: { status?: IncidentStatus; priority?: string; user: SessionUser }) {
  const where: Prisma.IncidentWhereInput = {
    ...(params.status ? { status: params.status } : {}),
    ...(params.priority ? { priority: params.priority as never } : {}),
  };
  // Reporter chỉ xem yêu cầu của mình (mục 2.1)
  if (!can(params.user.role, "incident:view_all")) where.reportedById = params.user.id;
  return prisma.incident.findMany({
    where,
    orderBy: [{ createdAt: "desc" }],
    include: { equipment: true, reportedBy: { select: { fullName: true } }, workOrder: { select: { id: true, code: true, status: true } } },
    take: 500,
  });
}

export async function getIncident(id: number, user: SessionUser) {
  const inc = await prisma.incident.findUnique({
    where: { id },
    include: {
      equipment: { include: { location: true } },
      reportedBy: { select: { fullName: true } },
      workOrder: { include: { technician: { include: { user: { select: { fullName: true } } } } } },
    },
  });
  if (!inc) return null;
  if (!can(user.role, "incident:view_all") && inc.reportedById !== user.id) {
    throw new AppError(403, "Bạn chỉ được xem sự cố do mình báo cáo.");
  }
  const attachments = await prisma.attachment.findMany({ where: { entityType: "Incident", entityId: id } });
  return { ...inc, attachments };
}

export async function updateIncident(id: number, u: IncUpdate, user: SessionUser, ip?: string) {
  if (!can(user.role, "incident:manage")) throw new AppError(403, "Chỉ Manager được xử lý sự cố.");
  return prisma.$transaction(async (tx) => {
    const inc = await tx.incident.findUnique({ where: { id }, include: { workOrder: true } });
    if (!inc) throw new AppError(404, "Không tìm thấy sự cố.");
    if (inc.status === "Closed") throw new AppError(409, "Sự cố đã đóng.");

    let data: Prisma.IncidentUpdateInput = {};
    switch (u.action) {
      case "triage":
        data = { priority: u.priority };
        break;
      case "createWorkOrder": {
        if (inc.workOrderId) throw new AppError(409, "Sự cố đã có Work Order liên kết.");
        await createWorkOrder(
          {
            equipmentId: inc.equipmentId,
            title: `[${inc.code}] ${inc.title}`,
            description: inc.description,
            type: "Corrective",
            priority: inc.priority,
            technicianId: u.technicianId ?? null,
            dueDate: u.dueDate ?? null,
            incidentId: inc.id,
          },
          user,
          ip,
          tx,
        );
        data = { status: u.technicianId ? "Assigned" : inc.status };
        break;
      }
      case "linkWorkOrder": {
        const wo = await tx.workOrder.findUnique({ where: { id: u.workOrderId } });
        if (!wo || wo.equipmentId !== inc.equipmentId) throw new AppError(422, "Work Order không cùng thiết bị.");
        data = { workOrder: { connect: { id: wo.id } }, status: wo.status === "InProgress" ? "InProgress" : "Assigned" };
        break;
      }
      case "resolve":
        if (!["Open", "Assigned", "InProgress"].includes(inc.status)) throw new AppError(409, "Trạng thái hiện tại không cho phép Resolved.");
        data = { status: "Resolved", resolution: u.resolution, resolvedAt: new Date() };
        break;
      case "close":
        if (inc.status !== "Resolved") throw new AppError(409, "Chỉ đóng sự cố đã Resolved.");
        if (inc.workOrder && !["Completed", "Cancelled"].includes(inc.workOrder.status)) {
          throw new AppError(409, `Work Order ${inc.workOrder.code} chưa hoàn tất.`);
        }
        data = { status: "Closed", closedAt: new Date() };
        break;
    }
    const updated = await tx.incident.update({ where: { id }, data });
    await writeAudit({ userId: user.id, action: `INC_${u.action.toUpperCase()}`, entityName: "Incident", entityId: id, before: inc, after: updated, ipAddress: ip }, tx);
    return updated;
  });
}

/** Đồng bộ trạng thái Incident theo tiến độ Work Order liên kết (gọi sau transition) */
export async function syncIncidentFromWorkOrder(workOrderId: number) {
  const wo = await prisma.workOrder.findUnique({ where: { id: workOrderId } });
  if (!wo) return;
  if (wo.status === "InProgress") {
    await prisma.incident.updateMany({ where: { workOrderId, status: { in: ["Open", "Assigned"] } }, data: { status: "InProgress" } });
  }
}
