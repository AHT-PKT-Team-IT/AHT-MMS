import type { Prisma, WorkOrderStatus } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { AppError } from "@/lib/api";
import { can } from "@/lib/rbac";
import { parseDateOnly } from "@/lib/dates";
import type { SessionUser } from "@/lib/auth";
import type { WorkOrderTransition, workOrderCreateSchema, workLogSchema } from "@/validations";
import { writeAudit } from "./audit.service";
import { computeNextDueDate } from "./plan.service";
import { notifyUsers } from "./notification.service";

type Tx = Prisma.TransactionClient;
type WoCreate = z.infer<typeof workOrderCreateSchema>;

export const OPEN_WO_STATUSES: WorkOrderStatus[] = ["Pending", "Assigned", "InProgress", "OnHold"];

/**
 * State machine (mục 4.3): Pending → Assigned → InProgress → Completed
 * OnHold từ Assigned/InProgress; Cancelled cần lý do; Completed cần kết quả.
 */
const TRANSITIONS: Record<WorkOrderTransition["action"], WorkOrderStatus[]> = {
  assign: ["Pending", "Assigned", "OnHold"],
  start: ["Assigned"],
  hold: ["Assigned", "InProgress"],
  resume: ["OnHold"],
  complete: ["InProgress"],
  verify: ["Completed"],
  cancel: ["Pending", "Assigned", "InProgress", "OnHold"],
};

async function nextCode(tx: Tx, prefix: "WO" | "INC", id: number) {
  const year = new Date().getUTCFullYear();
  return `${prefix}-${year}-${String(id).padStart(6, "0")}`;
}

export async function createWorkOrder(
  input: WoCreate & { planCycleDate?: Date | null },
  user: SessionUser,
  ip?: string,
  txIn?: Tx,
) {
  const run = async (tx: Tx) => {
    const eq = await tx.equipment.findUnique({ where: { id: input.equipmentId } });
    if (!eq || eq.status === "Retired") throw new AppError(422, "Thiết bị không tồn tại hoặc đã ngừng sử dụng.");

    let planCycleDate: Date | null = input.planCycleDate ?? null;
    if (input.planId) {
      const plan = await tx.maintenancePlan.findUnique({ where: { id: input.planId } });
      if (!plan || plan.equipmentId !== input.equipmentId) throw new AppError(422, "Kế hoạch không khớp với thiết bị.");
      planCycleDate ??= plan.nextDueDate;
      const dup = await tx.workOrder.findFirst({
        where: { planId: plan.id, planCycleDate, status: { not: "Cancelled" } },
      });
      if (dup) throw new AppError(409, `Kỳ bảo trì này đã có Work Order ${dup.code}.`);
    }

    const created = await tx.workOrder.create({
      data: {
        code: `TMP-${crypto.randomUUID()}`,
        equipmentId: input.equipmentId,
        planId: input.planId ?? null,
        planCycleDate,
        title: input.title,
        description: input.description,
        type: input.type,
        priority: input.priority,
        technicianId: input.technicianId ?? null,
        status: input.technicianId ? "Assigned" : "Pending",
        scheduledDate: input.scheduledDate ? parseDateOnly(input.scheduledDate) : planCycleDate,
        dueDate: input.dueDate ? parseDateOnly(input.dueDate) : planCycleDate,
        createdById: user.id,
      },
    });
    const wo = await tx.workOrder.update({ where: { id: created.id }, data: { code: await nextCode(tx, "WO", created.id) } });

    if (input.incidentId) {
      await tx.incident.update({
        where: { id: input.incidentId },
        data: { workOrderId: wo.id, status: wo.technicianId ? "Assigned" : undefined },
      });
    }
    await writeAudit({ userId: user.id, action: "CREATE", entityName: "WorkOrder", entityId: wo.id, after: wo, ipAddress: ip }, tx);
    if (wo.technicianId) await notifyAssignment(tx, wo.id, wo.technicianId, wo.code, wo.title);
    return wo;
  };
  return txIn ? run(txIn) : prisma.$transaction(run);
}

async function notifyAssignment(tx: Tx, woId: number, technicianId: number, code: string, title: string) {
  const tech = await tx.technician.findUnique({ where: { id: technicianId } });
  if (!tech) throw new AppError(422, "Kỹ thuật viên không tồn tại.");
  await notifyUsers(tx, [tech.userId], {
    type: "Assignment",
    title: `Bạn được giao ${code}`,
    message: title,
    referenceType: "WorkOrder",
    referenceId: woId,
    dedupeBase: `wo:${woId}:assign:tech:${technicianId}:${Date.now()}`,
  });
}

export async function listWorkOrders(params: {
  status?: WorkOrderStatus;
  technicianId?: number;
  equipmentId?: number;
  overdueOnly?: boolean;
  user: SessionUser;
}) {
  const where: Prisma.WorkOrderWhereInput = {
    ...(params.status ? { status: params.status } : {}),
    ...(params.technicianId ? { technicianId: params.technicianId } : {}),
    ...(params.equipmentId ? { equipmentId: params.equipmentId } : {}),
    ...(params.overdueOnly ? { status: { in: OPEN_WO_STATUSES }, dueDate: { lt: new Date() } } : {}),
  };
  // Technician chỉ xem việc được giao cho mình
  if (params.user.role === "Technician") where.technicianId = params.user.technicianId ?? -1;
  return prisma.workOrder.findMany({
    where,
    orderBy: [{ status: "asc" }, { dueDate: "asc" }],
    include: { equipment: true, technician: { include: { user: { select: { fullName: true } } } } },
    take: 500,
  });
}

export async function getWorkOrder(id: number, user: SessionUser) {
  const wo = await prisma.workOrder.findUnique({
    where: { id },
    include: {
      equipment: { include: { location: true } },
      plan: true,
      technician: { include: { user: { select: { fullName: true } } } },
      createdBy: { select: { fullName: true } },
      verifiedBy: { select: { fullName: true } },
      logs: { orderBy: { createdAt: "asc" }, include: { technician: { include: { user: { select: { fullName: true } } } } } },
      incidents: true,
    },
  });
  if (!wo) return null;
  if (user.role === "Technician" && wo.technicianId !== user.technicianId) {
    throw new AppError(403, "Bạn chỉ được xem Work Order được giao cho mình.");
  }
  const attachments = await prisma.attachment.findMany({ where: { entityType: "WorkOrder", entityId: id } });
  return { ...wo, attachments };
}

function assertExecutor(user: SessionUser, technicianId: number | null) {
  if (user.role === "Manager") return;
  if (user.role === "Technician" && technicianId && user.technicianId === technicianId) return;
  throw new AppError(403, "Chỉ kỹ thuật viên được giao hoặc Manager mới được cập nhật phiếu này.");
}

export async function transitionWorkOrder(id: number, t: WorkOrderTransition, user: SessionUser, ip?: string) {
  return prisma.$transaction(async (tx) => {
    const wo = await tx.workOrder.findUnique({ where: { id }, include: { plan: true } });
    if (!wo) throw new AppError(404, "Không tìm thấy Work Order.");
    if (!TRANSITIONS[t.action].includes(wo.status)) {
      throw new AppError(409, `Không thể "${t.action}" khi phiếu đang ở trạng thái ${wo.status}.`);
    }

    let data: Prisma.WorkOrderUpdateInput = {};
    switch (t.action) {
      case "assign": {
        if (!can(user.role, "workorder:assign")) throw new AppError(403, "Bạn không có quyền phân công.");
        const tech = await tx.technician.findUnique({ where: { id: t.technicianId }, include: { user: true } });
        if (!tech || !tech.user.isActive) throw new AppError(422, "Kỹ thuật viên không hợp lệ hoặc đã ngừng hoạt động.");
        data = { technician: { connect: { id: t.technicianId } }, status: "Assigned", dueDate: t.dueDate ? parseDateOnly(t.dueDate) : undefined };
        await notifyAssignment(tx, wo.id, t.technicianId, wo.code, wo.title);
        break;
      }
      case "start":
        assertExecutor(user, wo.technicianId);
        data = { status: "InProgress", startedAt: wo.startedAt ?? new Date() };
        break;
      case "hold":
        assertExecutor(user, wo.technicianId);
        data = { status: "OnHold", holdReason: t.reason };
        break;
      case "resume":
        assertExecutor(user, wo.technicianId);
        data = { status: wo.startedAt ? "InProgress" : "Assigned", holdReason: null };
        break;
      case "complete": {
        assertExecutor(user, wo.technicianId);
        if (!wo.technicianId) throw new AppError(422, "Phiếu chưa có kỹ thuật viên.");
        const now = new Date();
        data = {
          status: "Completed",
          completedAt: now,
          result: t.result,
          laborCost: t.laborCost ?? undefined,
          materialCost: t.materialCost ?? undefined,
        };
        await tx.maintenanceLog.create({
          data: {
            workOrderId: wo.id,
            technicianId: wo.technicianId,
            action: "Hoàn thành công việc",
            result: t.result,
            cause: t.cause,
            correctiveAction: t.correctiveAction,
            materialsUsed: t.materialsUsed,
            checklist: t.checklist ?? undefined,
            startedAt: wo.startedAt,
            endedAt: now,
          },
        });
        break;
      }
      case "verify": {
        if (!can(user.role, "workorder:verify")) throw new AppError(403, "Chỉ Manager được xác nhận hoàn thành.");
        if (wo.verifiedAt) throw new AppError(409, "Phiếu đã được xác nhận trước đó.");
        data = { verifiedAt: new Date(), verifiedBy: { connect: { id: user.id } } };
        // Cập nhật lịch kế tiếp chỉ khi đã xác nhận (mục 3.3 – không tự dời lịch khi chưa xác nhận)
        if (wo.plan && wo.completedAt && wo.plan.status !== "Retired") {
          const isCurrentCycle = !wo.planCycleDate || wo.planCycleDate.getTime() === wo.plan.nextDueDate.getTime();
          if (isCurrentCycle) {
            const next = computeNextDueDate(wo.plan, wo.completedAt);
            await tx.maintenancePlan.update({
              where: { id: wo.plan.id },
              data: { lastMaintenanceDate: wo.completedAt, nextDueDate: next, updatedBy: user.id },
            });
          }
        }
        break;
      }
      case "cancel":
        if (!can(user.role, "workorder:cancel")) throw new AppError(403, "Bạn không có quyền hủy phiếu.");
        data = { status: "Cancelled", cancelReason: t.reason };
        break;
    }

    const updated = await tx.workOrder.update({ where: { id }, data });
    await writeAudit(
      { userId: user.id, action: `WO_${t.action.toUpperCase()}`, entityName: "WorkOrder", entityId: id, before: wo, after: updated, ipAddress: ip },
      tx,
    );
    return updated;
  });
}

/** Ghi nhật ký tiến độ (không thay đổi trạng thái) */
export async function addWorkLog(id: number, input: z.infer<typeof workLogSchema>, user: SessionUser) {
  const wo = await prisma.workOrder.findUnique({ where: { id } });
  if (!wo) throw new AppError(404, "Không tìm thấy Work Order.");
  assertExecutor(user, wo.technicianId);
  if (!["InProgress", "OnHold", "Assigned"].includes(wo.status)) throw new AppError(409, "Chỉ ghi nhật ký cho phiếu đang mở.");
  const techId = user.technicianId ?? wo.technicianId;
  if (!techId) throw new AppError(422, "Phiếu chưa có kỹ thuật viên.");
  return prisma.maintenanceLog.create({
    data: {
      workOrderId: id,
      technicianId: techId,
      action: input.action,
      result: input.result,
      startedAt: input.startedAt ? new Date(input.startedAt) : null,
      endedAt: input.endedAt ? new Date(input.endedAt) : null,
    },
  });
}

/** Lịch sử bảo trì (mục 3.6) */
export async function listHistory(params: { equipmentId?: number; technicianId?: number; from?: Date; to?: Date }) {
  return prisma.maintenanceLog.findMany({
    where: {
      ...(params.technicianId ? { technicianId: params.technicianId } : {}),
      ...(params.equipmentId ? { workOrder: { equipmentId: params.equipmentId } } : {}),
      ...(params.from || params.to ? { createdAt: { gte: params.from, lte: params.to } } : {}),
    },
    orderBy: { createdAt: "desc" },
    include: {
      workOrder: { include: { equipment: { select: { code: true, name: true } } } },
      technician: { include: { user: { select: { fullName: true } } } },
    },
    take: 500,
  });
}

export { nextCode };
