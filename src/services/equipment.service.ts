import type { EquipmentStatus, Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { AppError } from "@/lib/api";
import { parseDateOnly } from "@/lib/dates";
import type { SessionUser } from "@/lib/auth";
import type { EquipmentInput } from "@/validations";
import { writeAudit } from "./audit.service";

export type EquipmentListParams = {
  q?: string;
  status?: string;
  categoryId?: number;
  locationId?: number;
  page: number;
  pageSize: number;
  sort?: string;
};

const SORTS: Record<string, Prisma.EquipmentOrderByWithRelationInput> = {
  code: { code: "asc" },
  name: { name: "asc" },
  newest: { createdAt: "desc" },
  status: { status: "asc" },
};

export async function listEquipment(p: EquipmentListParams) {
  const where: Prisma.EquipmentWhereInput = {
    ...(p.q
      ? {
          OR: [
            { code: { contains: p.q, mode: "insensitive" } },
            { name: { contains: p.q, mode: "insensitive" } },
            { serialNumber: { contains: p.q, mode: "insensitive" } },
            { ipAddress: { contains: p.q } },
          ],
        }
      : {}),
    ...(p.status ? { status: p.status as EquipmentStatus } : { status: { not: "Retired" } }),
    ...(p.categoryId ? { categoryId: p.categoryId } : {}),
    ...(p.locationId ? { locationId: p.locationId } : {}),
  };
  const [items, total] = await Promise.all([
    prisma.equipment.findMany({
      where,
      include: { category: true, location: true },
      orderBy: SORTS[p.sort ?? "code"] ?? SORTS.code,
      skip: (p.page - 1) * p.pageSize,
      take: p.pageSize,
    }),
    prisma.equipment.count({ where }),
  ]);
  return { items, total, page: p.page, pageSize: p.pageSize };
}

export async function getEquipmentDetail(id: number) {
  const eq = await prisma.equipment.findUnique({
    where: { id },
    include: {
      category: true,
      location: true,
      plans: { orderBy: { nextDueDate: "asc" } },
      workOrders: { orderBy: { createdAt: "desc" }, take: 50, include: { technician: { include: { user: true } } } },
      incidents: { orderBy: { createdAt: "desc" }, take: 50 },
    },
  });
  if (!eq) return null;
  const [history, attachments] = await Promise.all([
    prisma.maintenanceLog.findMany({
      where: { workOrder: { equipmentId: id } },
      orderBy: { createdAt: "desc" },
      include: { workOrder: true, technician: { include: { user: true } } },
      take: 100,
    }),
    prisma.attachment.findMany({ where: { entityType: "Equipment", entityId: id }, orderBy: { createdAt: "desc" } }),
  ]);
  return { ...eq, history, attachments };
}

function toData(input: Partial<EquipmentInput>) {
  return {
    ...input,
    purchaseDate: input.purchaseDate ? parseDateOnly(input.purchaseDate) : input.purchaseDate === null ? null : undefined,
    warrantyExpiry: input.warrantyExpiry ? parseDateOnly(input.warrantyExpiry) : input.warrantyExpiry === null ? null : undefined,
  };
}

export async function createEquipment(input: EquipmentInput, user: SessionUser, ip?: string) {
  const exists = await prisma.equipment.findUnique({ where: { code: input.code } });
  if (exists) throw new AppError(409, `Mã thiết bị "${input.code}" đã tồn tại.`);
  return prisma.$transaction(async (tx) => {
    const eq = await tx.equipment.create({
      data: { ...toData(input), code: input.code, name: input.name, categoryId: input.categoryId, locationId: input.locationId, createdBy: user.id, updatedBy: user.id },
    });
    await writeAudit({ userId: user.id, action: "CREATE", entityName: "Equipment", entityId: eq.id, after: eq, ipAddress: ip }, tx);
    return eq;
  });
}

export async function updateEquipment(id: number, input: Partial<EquipmentInput>, user: SessionUser, ip?: string) {
  const before = await prisma.equipment.findUnique({ where: { id } });
  if (!before) throw new AppError(404, "Không tìm thấy thiết bị.");
  if (before.status === "Retired") throw new AppError(409, "Thiết bị đã ngừng sử dụng, không thể chỉnh sửa.");
  return prisma.$transaction(async (tx) => {
    const eq = await tx.equipment.update({ where: { id }, data: { ...toData(input), updatedBy: user.id } });
    await writeAudit({ userId: user.id, action: "UPDATE", entityName: "Equipment", entityId: id, before, after: eq, ipAddress: ip }, tx);
    return eq;
  });
}

/** Không xóa cứng thiết bị đã phát sinh giao dịch: chuyển sang Retired (mục 3.2) */
export async function retireEquipment(id: number, user: SessionUser, ip?: string) {
  const before = await prisma.equipment.findUnique({ where: { id } });
  if (!before) throw new AppError(404, "Không tìm thấy thiết bị.");
  const openWo = await prisma.workOrder.count({
    where: { equipmentId: id, status: { in: ["Pending", "Assigned", "InProgress", "OnHold"] } },
  });
  if (openWo > 0) throw new AppError(409, `Thiết bị còn ${openWo} Work Order đang mở. Hãy hoàn tất hoặc hủy trước.`);
  return prisma.$transaction(async (tx) => {
    const eq = await tx.equipment.update({
      where: { id },
      data: { status: "Retired", retiredAt: new Date(), updatedBy: user.id },
    });
    await tx.maintenancePlan.updateMany({ where: { equipmentId: id, status: { not: "Retired" } }, data: { status: "Retired" } });
    await writeAudit({ userId: user.id, action: "RETIRE", entityName: "Equipment", entityId: id, before, after: eq, ipAddress: ip }, tx);
    return eq;
  });
}

export async function equipmentOptions() {
  return prisma.equipment.findMany({
    where: { status: { not: "Retired" } },
    select: { id: true, code: true, name: true },
    orderBy: { code: "asc" },
  });
}
