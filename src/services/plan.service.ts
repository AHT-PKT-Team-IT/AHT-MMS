import type { MaintenancePlan, PlanStatus, Prisma } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { AppError } from "@/lib/api";
import { addFrequency, dateOnlyString, parseDateOnly, toLocalDateString } from "@/lib/dates";
import type { SessionUser } from "@/lib/auth";
import type { planCreateSchema, planUpdateSchema } from "@/validations";
import { writeAudit } from "./audit.service";

type PlanCreate = z.infer<typeof planCreateSchema>;
type PlanUpdate = z.infer<typeof planUpdateSchema>;

/**
 * Tính ngày bảo trì kế tiếp sau khi một kỳ được XÁC NHẬN hoàn thành (mục 4.4).
 * - FromCompletion: ngày hoàn thành (theo TZ) + chu kỳ.
 * - Fixed: ngày kỳ hiện tại + chu kỳ, lặp đến khi vượt quá ngày hoàn thành (không dồn lịch đã qua).
 */
export function computeNextDueDate(
  plan: Pick<MaintenancePlan, "frequencyType" | "frequencyValue" | "scheduleMode" | "nextDueDate">,
  completedAt: Date,
): Date {
  const completedDay = parseDateOnly(toLocalDateString(completedAt));
  if (plan.scheduleMode === "FromCompletion") {
    return addFrequency(completedDay, plan.frequencyType, plan.frequencyValue);
  }
  let next = addFrequency(plan.nextDueDate, plan.frequencyType, plan.frequencyValue);
  let guard = 0;
  while (next.getTime() <= completedDay.getTime() && guard++ < 1000) {
    next = addFrequency(next, plan.frequencyType, plan.frequencyValue);
  }
  return next;
}

export async function listPlans(params: { status?: PlanStatus; equipmentId?: number; ownerId?: number; locationId?: number }) {
  const where: Prisma.MaintenancePlanWhereInput = {
    status: params.status ?? { not: "Retired" },
    ...(params.equipmentId ? { equipmentId: params.equipmentId } : {}),
    ...(params.ownerId ? { ownerId: params.ownerId } : {}),
    ...(params.locationId ? { equipment: { locationId: params.locationId } } : {}),
  };
  return prisma.maintenancePlan.findMany({
    where,
    orderBy: { nextDueDate: "asc" },
    include: { equipment: { include: { location: true } }, owner: { select: { id: true, fullName: true } } },
  });
}

export async function getPlan(id: number) {
  return prisma.maintenancePlan.findUnique({
    where: { id },
    include: {
      equipment: true,
      owner: { select: { id: true, fullName: true } },
      workOrders: { orderBy: { createdAt: "desc" }, take: 20 },
    },
  });
}

export async function createPlan(input: PlanCreate, user: SessionUser, ip?: string) {
  const eq = await prisma.equipment.findUnique({ where: { id: input.equipmentId } });
  if (!eq || eq.status === "Retired") throw new AppError(422, "Thiết bị không tồn tại hoặc đã ngừng sử dụng.");
  const start = parseDateOnly(input.startDate);
  const next = input.nextDueDate ? parseDateOnly(input.nextDueDate) : start;
  if (next < start) throw new AppError(422, "Ngày kế tiếp không được trước ngày bắt đầu.");

  return prisma.$transaction(async (tx) => {
    const plan = await tx.maintenancePlan.create({
      data: {
        equipmentId: input.equipmentId,
        name: input.name,
        description: input.description,
        frequencyType: input.frequencyType,
        frequencyValue: input.frequencyValue,
        scheduleMode: input.scheduleMode,
        startDate: start,
        nextDueDate: next,
        ownerId: input.ownerId ?? user.id,
        checklist: input.checklist ?? undefined,
        createdBy: user.id,
        updatedBy: user.id,
      },
    });
    await writeAudit({ userId: user.id, action: "CREATE", entityName: "MaintenancePlan", entityId: plan.id, after: plan, ipAddress: ip }, tx);
    return plan;
  });
}

/** Thay đổi lịch là thao tác nhạy cảm -> ghi audit (mục 2.1) */
export async function updatePlan(id: number, input: PlanUpdate, user: SessionUser, ip?: string) {
  const before = await prisma.maintenancePlan.findUnique({ where: { id } });
  if (!before) throw new AppError(404, "Không tìm thấy kế hoạch.");
  if (before.status === "Retired") throw new AppError(409, "Kế hoạch đã ngừng, không thể sửa.");
  return prisma.$transaction(async (tx) => {
    const plan = await tx.maintenancePlan.update({
      where: { id },
      data: {
        name: input.name,
        description: input.description,
        frequencyType: input.frequencyType,
        frequencyValue: input.frequencyValue,
        scheduleMode: input.scheduleMode,
        startDate: input.startDate ? parseDateOnly(input.startDate) : undefined,
        nextDueDate: input.nextDueDate ? parseDateOnly(input.nextDueDate) : undefined,
        ownerId: input.ownerId,
        checklist: input.checklist,
        updatedBy: user.id,
      },
    });
    await writeAudit({ userId: user.id, action: "UPDATE_SCHEDULE", entityName: "MaintenancePlan", entityId: id, before, after: plan, ipAddress: ip }, tx);
    return plan;
  });
}

export async function setPlanStatus(id: number, status: PlanStatus, user: SessionUser, ip?: string) {
  const before = await prisma.maintenancePlan.findUnique({ where: { id } });
  if (!before) throw new AppError(404, "Không tìm thấy kế hoạch.");
  if (before.status === "Retired") throw new AppError(409, "Kế hoạch đã ngừng vĩnh viễn.");
  return prisma.$transaction(async (tx) => {
    const plan = await tx.maintenancePlan.update({ where: { id }, data: { status, updatedBy: user.id } });
    await writeAudit({ userId: user.id, action: `STATUS_${status.toUpperCase()}`, entityName: "MaintenancePlan", entityId: id, before, after: plan, ipAddress: ip }, tx);
    return plan;
  });
}

/** Dữ liệu lịch tháng (calendar view) */
export async function calendarMonth(year: number, month: number) {
  const from = new Date(Date.UTC(year, month - 1, 1));
  const to = new Date(Date.UTC(year, month, 1));
  const plans = await prisma.maintenancePlan.findMany({
    where: { status: "Active", nextDueDate: { gte: from, lt: to } },
    include: { equipment: { select: { code: true, name: true } } },
    orderBy: { nextDueDate: "asc" },
  });
  const byDay = new Map<string, typeof plans>();
  for (const p of plans) {
    const k = dateOnlyString(p.nextDueDate);
    byDay.set(k, [...(byDay.get(k) ?? []), p]);
  }
  return byDay;
}
