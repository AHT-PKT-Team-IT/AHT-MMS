import { prisma } from "@/lib/prisma";
import { todayDateOnly } from "@/lib/dates";
import { getThresholds } from "./settings.service";
import { OPEN_WO_STATUSES } from "./workorder.service";

export async function getDashboard(filters: { locationId?: number; categoryId?: number } = {}) {
  const today = todayDateOnly();
  const t = await getThresholds();
  const soon = new Date(today.getTime() + t.upcoming * 86_400_000);
  const eqWhere = {
    status: { not: "Retired" as const },
    ...(filters.locationId ? { locationId: filters.locationId } : {}),
    ...(filters.categoryId ? { categoryId: filters.categoryId } : {}),
  };
  const planEq = { equipment: eqWhere };

  const [total, operational, underMaint, outOfService, upcoming, overdue, openIncidents, woByStatus, dueList, highIncidents, monthly] =
    await Promise.all([
      prisma.equipment.count({ where: eqWhere }),
      prisma.equipment.count({ where: { ...eqWhere, status: "Operational" } }),
      prisma.equipment.count({ where: { ...eqWhere, status: "UnderMaintenance" } }),
      prisma.equipment.count({ where: { ...eqWhere, status: "OutOfService" } }),
      prisma.maintenancePlan.count({ where: { status: "Active", ...planEq, nextDueDate: { gte: today, lte: soon } } }),
      prisma.maintenancePlan.count({ where: { status: "Active", ...planEq, nextDueDate: { lt: today } } }),
      prisma.incident.count({ where: { status: { in: ["Open", "Assigned", "InProgress"] }, equipment: eqWhere } }),
      prisma.workOrder.groupBy({ by: ["status"], _count: { _all: true }, where: { equipment: eqWhere } }),
      prisma.maintenancePlan.findMany({
        where: { status: "Active", ...planEq, nextDueDate: { lte: soon } },
        orderBy: { nextDueDate: "asc" },
        take: 10,
        include: { equipment: { select: { id: true, code: true, name: true } } },
      }),
      prisma.incident.findMany({
        where: { status: { in: ["Open", "Assigned", "InProgress"] }, priority: { in: ["High", "Critical"] }, equipment: eqWhere },
        orderBy: { createdAt: "desc" },
        take: 8,
        include: { equipment: { select: { code: true } } },
      }),
      prisma.$queryRaw<{ month: string; count: bigint }[]>`
        SELECT to_char(date_trunc('month', completed_at AT TIME ZONE 'UTC'), 'YYYY-MM') AS month, COUNT(*)::bigint AS count
        FROM work_orders
        WHERE status = 'Completed' AND completed_at >= (NOW() - INTERVAL '6 months')
        GROUP BY 1 ORDER BY 1`,
    ]);

  return {
    kpi: { total, operational, underMaint, outOfService, upcoming, overdue, openIncidents },
    woByStatus: woByStatus.map((r) => ({ status: r.status, count: r._count._all })),
    dueList,
    highIncidents,
    monthly: monthly.map((m) => ({ month: m.month, count: Number(m.count) })),
    openWoStatuses: OPEN_WO_STATUSES,
  };
}
