import Link from "next/link";
import type { WorkOrderStatus } from "@prisma/client";
import { pageUser, num, str, type SP } from "@/lib/page-auth";
import { can } from "@/lib/rbac";
import { formatDate, todayDateOnly } from "@/lib/dates";
import { listWorkOrders } from "@/services/workorder.service";
import { technicianOptions } from "@/services/admin.service";
import { Badge, Card, EmptyState, PageHeader, STATUS_LABEL } from "@/components/ui";

export const metadata = { title: "Work Orders" };

const STATUSES: WorkOrderStatus[] = ["Pending", "Assigned", "InProgress", "OnHold", "Completed", "Cancelled"];

export default async function WorkOrdersPage({ searchParams }: { searchParams: SP }) {
  const user = await pageUser("workorder:view");
  const status = str(searchParams.status) as WorkOrderStatus | undefined;
  const technicianId = num(searchParams.technicianId);
  const overdueOnly = searchParams.overdue === "1";
  const [items, techs] = await Promise.all([
    listWorkOrders({ user, status, technicianId, overdueOnly }),
    user.role === "Technician" ? Promise.resolve([]) : technicianOptions(),
  ]);
  const today = todayDateOnly();

  return (
    <>
      <PageHeader
        title={user.role === "Technician" ? "Việc được giao" : "Work Orders"}
        crumbs={[{ label: "Bảo trì" }, { label: "Work Orders" }]}
        actions={can(user.role, "workorder:create") && <Link className="btn-primary" href="/maintenance/work-orders/new">+ Work Order</Link>}
      />
      <Card>
        <form className="flex flex-wrap gap-2 mb-4">
          <select name="status" defaultValue={status ?? ""} className="input w-auto" aria-label="Trạng thái">
            <option value="">Tất cả trạng thái</option>
            {STATUSES.map((s) => <option key={s} value={s}>{STATUS_LABEL[s]}</option>)}
          </select>
          {techs.length > 0 && (
            <select name="technicianId" defaultValue={technicianId ?? ""} className="input w-auto" aria-label="Kỹ thuật viên">
              <option value="">Tất cả KTV</option>
              {techs.map((t) => <option key={t.id} value={t.id}>{t.user.fullName}</option>)}
            </select>
          )}
          <label className="flex items-center gap-2 text-table">
            <input type="checkbox" name="overdue" value="1" defaultChecked={overdueOnly} /> Chỉ quá hạn
          </label>
          <button className="btn-secondary">Lọc</button>
        </form>
        {items.length === 0 ? (
          <EmptyState title="Không có Work Order" hint={user.role === "Technician" ? "Bạn chưa được giao việc nào." : undefined} />
        ) : (
          <div className="overflow-x-auto">
            <table className="table">
              <thead><tr><th>Mã</th><th>Thiết bị</th><th>Tiêu đề</th><th>Loại</th><th>Ưu tiên</th><th>KTV</th><th>Hạn</th><th>Trạng thái</th></tr></thead>
              <tbody>
                {items.map((w) => {
                  const overdue = w.dueDate && w.dueDate < today && !["Completed", "Cancelled"].includes(w.status);
                  return (
                    <tr key={w.id}>
                      <td><Link className="link font-medium" href={`/maintenance/work-orders/${w.id}`}>{w.code}</Link></td>
                      <td>{w.equipment.code}</td>
                      <td>{w.title}</td>
                      <td>{w.type}</td>
                      <td><Badge value={w.priority} /></td>
                      <td>{w.technician?.user.fullName ?? "—"}</td>
                      <td className={overdue ? "text-danger font-medium" : undefined}>{formatDate(w.dueDate)}{overdue && " (quá hạn)"}</td>
                      <td>
                        <Badge value={w.status} />
                        {w.status === "Completed" && !w.verifiedAt && <span className="helper block">Chờ xác nhận</span>}
                      </td>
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
