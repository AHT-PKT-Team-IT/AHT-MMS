import Link from "next/link";
import { pageUser, num, str, type SP } from "@/lib/page-auth";
import { can } from "@/lib/rbac";
import { dateOnlyString, daysUntil, formatDate } from "@/lib/dates";
import { prisma } from "@/lib/prisma";
import { listPlans } from "@/services/plan.service";
import { locationOptions } from "@/services/admin.service";
import { Badge, Card, EmptyState, PageHeader } from "@/components/ui";
import { PlanActions } from "@/features/maintenance/PlanActions";

export const metadata = { title: "Kế hoạch bảo trì" };

const FREQ: Record<string, string> = { Day: "ngày", Week: "tuần", Month: "tháng", Quarter: "quý", Year: "năm", Custom: "ngày (tùy chỉnh)" };

export default async function PlansPage({ searchParams }: { searchParams: SP }) {
  const user = await pageUser("plan:view");
  const status = str(searchParams.status) as "Active" | "Paused" | undefined;
  const locationId = num(searchParams.locationId);
  const highlight = num(searchParams.highlight);
  const [plans, locations] = await Promise.all([listPlans({ status, locationId }), locationOptions()]);
  const cycleWos = await prisma.workOrder.findMany({
    where: { planId: { in: plans.map((p) => p.id) }, status: { not: "Cancelled" } },
    select: { planId: true, planCycleDate: true, id: true, code: true },
  });
  const manage = can(user.role, "plan:manage");

  return (
    <>
      <PageHeader
        title="Kế hoạch bảo trì"
        crumbs={[{ label: "Bảo trì" }, { label: "Kế hoạch" }]}
        actions={
          <>
            <Link href="/maintenance/calendar" className="btn-secondary">Xem lịch</Link>
            {manage && <Link href="/maintenance/plans/new" className="btn-primary">+ Kế hoạch</Link>}
          </>
        }
      />
      <Card>
        <form className="flex flex-wrap gap-2 mb-4">
          <select name="status" defaultValue={status ?? ""} className="input w-auto" aria-label="Trạng thái">
            <option value="">Đang áp dụng & tạm dừng</option>
            <option value="Active">Đang áp dụng</option>
            <option value="Paused">Tạm dừng</option>
          </select>
          <select name="locationId" defaultValue={locationId ?? ""} className="input w-auto" aria-label="Khu vực">
            <option value="">Tất cả khu vực</option>
            {locations.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
          </select>
          <button className="btn-secondary">Lọc</button>
        </form>
        {plans.length === 0 ? (
          <EmptyState title="Chưa có kế hoạch" action={manage && <Link href="/maintenance/plans/new" className="btn-primary">Tạo kế hoạch</Link>} />
        ) : (
          <div className="overflow-x-auto">
            <table className="table">
              <thead>
                <tr><th>Thiết bị</th><th>Kế hoạch</th><th>Khu vực</th><th>Chu kỳ</th><th>Lần cuối</th><th>Kế tiếp</th><th>Tình trạng</th><th>Phụ trách</th><th>WO kỳ này</th><th /></tr>
              </thead>
              <tbody>
                {plans.map((p) => {
                  const days = daysUntil(p.nextDueDate);
                  const wo = cycleWos.find((w) => w.planId === p.id && w.planCycleDate && dateOnlyString(w.planCycleDate) === dateOnlyString(p.nextDueDate));
                  const due = p.status !== "Active" ? null : days < 0 ? "Overdue" : days === 0 ? "DueToday" : days <= 7 ? "Upcoming" : null;
                  return (
                    <tr key={p.id} className={highlight === p.id ? "bg-amber-50" : undefined}>
                      <td><Link className="link" href={`/equipment/${p.equipmentId}`}>{p.equipment.code}</Link></td>
                      <td>{p.name}</td>
                      <td>{p.equipment.location.name}</td>
                      <td>{p.frequencyValue} {FREQ[p.frequencyType]}</td>
                      <td>{formatDate(p.lastMaintenanceDate)}</td>
                      <td>{formatDate(p.nextDueDate)}</td>
                      <td>{p.status !== "Active" ? <Badge value={p.status} /> : due ? <Badge value={due} label={days < 0 ? `Quá ${-days} ngày` : days === 0 ? "Hôm nay" : `Còn ${days} ngày`} /> : <span className="helper">Còn {days} ngày</span>}</td>
                      <td>{p.owner?.fullName ?? "—"}</td>
                      <td>{wo ? <Link className="link" href={`/maintenance/work-orders/${wo.id}`}>{wo.code}</Link> : "—"}</td>
                      <td><PlanActions id={p.id} status={p.status} equipmentId={p.equipmentId} name={p.name} hasCycleWo={!!wo} canManage={can(user.role, "workorder:create") && manage} /></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </>
  );
}
