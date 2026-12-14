import Link from "next/link";
import type { IncidentStatus } from "@prisma/client";
import { pageUser, str, type SP } from "@/lib/page-auth";
import { can } from "@/lib/rbac";
import { formatDateTime } from "@/lib/dates";
import { listIncidents } from "@/services/incident.service";
import { Badge, Card, EmptyState, PageHeader, STATUS_LABEL } from "@/components/ui";

export const metadata = { title: "Sự cố" };

export default async function IncidentsPage({ searchParams }: { searchParams: SP }) {
  const user = await pageUser();
  const status = str(searchParams.status) as IncidentStatus | undefined;
  const priority = str(searchParams.priority);
  const items = await listIncidents({ user, status, priority });
  const mineOnly = !can(user.role, "incident:view_all");

  return (
    <>
      <PageHeader
        title={mineOnly ? "Sự cố tôi đã báo" : "Sự cố"}
        crumbs={[{ label: "Sự cố" }]}
        actions={can(user.role, "incident:create") && <Link className="btn-primary" href="/incidents/new">+ Báo sự cố</Link>}
      />
      <Card>
        <form className="flex flex-wrap gap-2 mb-4">
          <select name="status" defaultValue={status ?? ""} className="input w-auto" aria-label="Trạng thái">
            <option value="">Tất cả trạng thái</option>
            {["Open", "Assigned", "InProgress", "Resolved", "Closed"].map((s) => <option key={s} value={s}>{STATUS_LABEL[s]}</option>)}
          </select>
          <select name="priority" defaultValue={priority ?? ""} className="input w-auto" aria-label="Mức độ">
            <option value="">Tất cả mức độ</option>
            {["Low", "Medium", "High", "Critical"].map((s) => <option key={s} value={s}>{STATUS_LABEL[s]}</option>)}
          </select>
          <button className="btn-secondary">Lọc</button>
        </form>
        {items.length === 0 ? (
          <EmptyState title="Không có sự cố" action={can(user.role, "incident:create") && <Link className="btn-primary" href="/incidents/new">Báo sự cố</Link>} />
        ) : (
          <div className="overflow-x-auto">
            <table className="table">
              <thead><tr><th>Mã</th><th>Thiết bị</th><th>Tiêu đề</th><th>Mức độ</th><th>Người báo</th><th>Thời điểm</th><th>Work Order</th><th>Trạng thái</th></tr></thead>
              <tbody>
                {items.map((i) => (
                  <tr key={i.id}>
                    <td><Link className="link font-medium" href={`/incidents/${i.id}`}>{i.code}</Link></td>
                    <td>{i.equipment.code}</td>
                    <td>{i.title}</td>
                    <td><Badge value={i.priority} /></td>
                    <td>{i.reportedBy.fullName}</td>
                    <td className="whitespace-nowrap">{formatDateTime(i.occurredAt)}</td>
                    <td>{i.workOrder ? <span>{i.workOrder.code} <Badge value={i.workOrder.status} /></span> : "—"}</td>
                    <td><Badge value={i.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </>
  );
}
