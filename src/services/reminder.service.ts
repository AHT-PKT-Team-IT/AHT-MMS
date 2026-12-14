import type { NotificationType } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { dateOnlyString, daysUntil, formatDate } from "@/lib/dates";
import { logger } from "@/lib/logger";
import { notifyUsers } from "./notification.service";
import { getThresholds } from "./settings.service";

export type Thresholds = { upcoming: number; approaching: number };

/** Phân loại ngưỡng cảnh báo (mục 4.5). Trả null nếu chưa tới ngưỡng. */
export function classify(days: number, t: Thresholds): NotificationType | null {
  if (days < 0) return "Overdue";
  if (days === 0) return "DueToday";
  if (days <= t.approaching) return "Approaching";
  if (days <= t.upcoming) return "Upcoming";
  return null;
}

const LABEL: Record<string, string> = {
  Upcoming: "Sắp đến hạn",
  Approaching: "Gần đến hạn",
  DueToday: "Đến hạn hôm nay",
  Overdue: "Quá hạn",
};

/**
 * Quét kế hoạch Active và sinh thông báo. Idempotent: chạy lại không tạo trùng.
 * Không tự động đóng Incident hay hoàn thành Work Order (mục 9).
 */
export async function runReminders(now: Date = new Date()) {
  const run = await prisma.cronRun.create({ data: { job: "reminders" } });
  const summary = { scanned: 0, created: 0, skippedHasWorkOrder: 0, byType: {} as Record<string, number> };
  try {
    const t = await getThresholds();
    const managers = await prisma.user.findMany({ where: { isActive: true, role: { name: "Manager" } }, select: { id: true } });
    const managerIds = managers.map((m) => m.id);

    const plans = await prisma.maintenancePlan.findMany({
      where: { status: "Active", equipment: { status: { not: "Retired" } } },
      include: {
        equipment: { select: { code: true, name: true } },
        workOrders: { where: { status: { not: "Cancelled" } }, select: { planCycleDate: true, status: true, technician: { select: { userId: true } } } },
      },
    });

    for (const plan of plans) {
      summary.scanned++;
      const days = daysUntil(plan.nextDueDate, now);
      const type = classify(days, t);
      if (!type) continue;

      const cycle = dateOnlyString(plan.nextDueDate);
      const cycleWo = plan.workOrders.find((w) => w.planCycleDate && dateOnlyString(w.planCycleDate) === cycle);

      // "Approaching": chỉ nhắc lại nếu chưa có Work Order phù hợp
      if (type === "Approaching" && cycleWo) {
        summary.skippedHasWorkOrder++;
        continue;
      }

      const recipients = new Set<number>();
      if (plan.ownerId) recipients.add(plan.ownerId);
      else managerIds.forEach((id) => recipients.add(id));
      if (type === "Overdue") managerIds.forEach((id) => recipients.add(id));
      if (cycleWo?.technician?.userId) recipients.add(cycleWo.technician.userId);

      const created = await notifyUsers(prisma, Array.from(recipients), {
        type,
        title: `${LABEL[type]}: ${plan.equipment.code} – ${plan.name}`,
        message:
          type === "Overdue"
            ? `Quá hạn ${Math.abs(days)} ngày (hạn ${formatDate(plan.nextDueDate)}).`
            : `Hạn bảo trì ${formatDate(plan.nextDueDate)} (còn ${days} ngày).`,
        referenceType: "MaintenancePlan",
        referenceId: plan.id,
        dueDate: plan.nextDueDate,
        dedupeBase: `plan:${plan.id}:cycle:${cycle}:${type}`,
      });
      summary.created += created;
      summary.byType[type] = (summary.byType[type] ?? 0) + created;
    }

    await prisma.cronRun.update({ where: { id: run.id }, data: { finishedAt: new Date(), success: true, summary } });
    logger.info("reminders completed", summary);
    return summary;
  } catch (err) {
    await prisma.cronRun.update({ where: { id: run.id }, data: { finishedAt: new Date(), success: false, error: String(err) } });
    logger.error("reminders failed", { err: String(err) });
    throw err;
  }
}

/** Giám sát: lần chạy thành công gần nhất (cảnh báo nếu worker ngừng chạy nhiều kỳ) */
export async function lastSuccessfulRun() {
  return prisma.cronRun.findFirst({ where: { job: "reminders", success: true }, orderBy: { startedAt: "desc" } });
}
