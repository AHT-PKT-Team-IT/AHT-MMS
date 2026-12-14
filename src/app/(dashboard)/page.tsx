import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { can } from "@/lib/rbac";
import { num, type SP } from "@/lib/page-auth";
import { daysUntil, formatDate, formatDateTime } from "@/lib/dates";
import { getDashboard } from "@/services/dashboard.service";
import { lastSuccessfulRun } from "@/services/reminder.service";
import { categoryOptions, locationOptions } from "@/services/admin.service";
import { Badge, Card, EmptyState, Kpi, PageHeader, STATUS_LABEL } from "@/components/ui";

export const metadata = { title: "Tổng quan" };

export default async function DashboardPage({ searchParams }: { searchParams: SP }) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (!can(user.role, "dashboard:view")) redirect("/incidents");

  const filters = { locationId: num(searchParams.locationId), categoryId: num(searchParams.categoryId) };
  const [d, lastRun, locations, categories] = await Promise.all([
    getDashboard(filters),
    lastSuccessfulRun(),
    locationOptions(),
    categoryOptions(),
  ]);
  const cronStale = !lastRun || Date.now() - lastRun.startedAt.getTime() > 36 * 3600_000;
  const maxWo = Math.max(1, ...d.woByStatus.map((w) => w.count));
  const maxMonth = Math.max(1, ...d.monthly.map((m) => m.count));

  return (
    <>
      <PageHeader
        title="Tổng quan"
        description="Tình trạng thiết bị, lịch bảo trì và sự cố"
        actions={
          <form className="flex flex-wrap gap-2">
            <select name="locationId" defaultValue={filters.locationId ?? ""} className="input w-auto" aria-label="Lọc vị trí">
              <option value="">Tất cả vị trí</option>
              {locations.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
            </select>
            <select name="categoryId" defaultValue={filters.categoryId ?? ""} className="input w-auto" aria-label="Lọc danh mục">
              <option value="">Tất cả loại</option>
              {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
            <button className="btn-secondary">Lọc</button>
          </form>
        }
      />

      {cronStale && can(user.role, "admin:settings") && (
        <div role="alert" className="mb-4 rounded-ctl border border-amber-200 bg-amber-50 px-3 py-2 text-warning">
          Tác vụ nhắc lịch chưa chạy thành công trong 36 giờ qua
          {lastRun ? ` (lần cuối ${formatDateTime(lastRun.startedAt)})` : ""}. Kiểm tra Vercel Cron và CRON_SECRET.
        </div>
      )}

      <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4 mb-6">
        <Kpi label="Tổng thiết bị" value={d.kpi.total} href="/equipment" />
        <Kpi label="Đang hoạt động" value={d.kpi.operational} tone="success" href="/equipment?status=Operational" />
        <Kpi label="Đang bảo trì" value={d.kpi.underMaint} tone="primary" href="/equipment?status=UnderMaintenance" />
        <Kpi label="Sắp đến hạn" value={d.kpi.upcoming} tone="warning" href="/maintenance/plans" />
        <Kpi label="Quá hạn" value={d.kpi.overdue} tone="danger" href="/maintenance/plans" />
        <Kpi label="Sự cố đang mở" value={d.kpi.openIncidents} tone="danger" href="/incidents" />
      </div>

      <div className="grid lg:grid-cols-2 gap-6 mb-6">
        <Card title="Work Order theo trạng thái">
          {d.woByStatus.length === 0 ? (
            <EmptyState title="Chưa có Work Order" />
          ) : (
            <ul className="space-y-2">
              {d.woByStatus.map((w) => (
                <li key={w.status} className="grid grid-cols-[120px_1fr_40px] items-center gap-3">
                  <span className="text-table">{STATUS_LABEL[w.status]}</span>
                  <div className="h-3 rounded bg-slate-100" role="img" aria-label={`${STATUS_LABEL[w.status]}: ${w.count}`}>
                    <div className="h-3 rounded bg-primary" style={{ width: `${(w.count / maxWo) * 100}%` }} />
                  </div>
                  <span className="num text-table">{w.count}</span>
                </li>
              ))}
            </ul>
          )}
        </Card>
        <Card title="Bảo trì hoàn thành theo tháng (6 tháng)">
          {d.monthly.length === 0 ? (
            <EmptyState title="Chưa có dữ liệu" />
          ) : (
            <div className="flex items-end gap-3 h-40">
              {d.monthly.map((m) => (
                <div key={m.month} className="flex-1 flex flex-col items-center gap-1">
                  <span className="helper tabular-nums">{m.count}</span>
                  <div className="w-full rounded-t bg-success" style={{ height: `${(m.count / maxMonth) * 100}%` }} />
                  <span className="helper">{m.month.slice(5)}/{m.month.slice(2, 4)}</span>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        <Card title="Việc đến hạn / quá hạn" actions={<Link href="/maintenance/plans" className="link text-table">Xem tất cả</Link>}>
          {d.dueList.length === 0 ? (
            <EmptyState title="Không có việc đến hạn" hint="Các kế hoạch trong ngưỡng cảnh báo sẽ hiện ở đây." />
          ) : (
            <table className="table">
              <thead><tr><th>Thiết bị</th><th>Kế hoạch</th><th>Hạn</th><th>Tình trạng</th></tr></thead>
              <tbody>
                {d.dueList.map((p) => {
                  const days = daysUntil(p.nextDueDate);
                  return (
                    <tr key={p.id}>
                      <td><Link className="link" href={`/equipment/${p.equipment.id}`}>{p.equipment.code}</Link></td>
                      <td>{p.name}</td>
                      <td>{formatDate(p.nextDueDate)}</td>
                      <td><Badge value={days < 0 ? "Overdue" : days === 0 ? "DueToday" : "Upcoming"} label={days < 0 ? `Quá ${-days} ngày` : days === 0 ? "Hôm nay" : `Còn ${days} ngày`} /></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </Card>
        <Card title="Sự cố ưu tiên cao" actions={<Link href="/incidents" className="link text-table">Xem tất cả</Link>}>
          {d.highIncidents.length === 0 ? (
            <EmptyState title="Không có sự cố High/Critical đang mở" />
          ) : (
            <table className="table">
              <thead><tr><th>Mã</th><th>Thiết bị</th><th>Tiêu đề</th><th>Mức độ</th></tr></thead>
              <tbody>
                {d.highIncidents.map((i) => (
                  <tr key={i.id}>
                    <td><Link className="link" href={`/incidents/${i.id}`}>{i.code}</Link></td>
                    <td>{i.equipment.code}</td>
                    <td>{i.title}</td>
                    <td><Badge value={i.priority} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Card>
      </div>
    </>
  );
}
