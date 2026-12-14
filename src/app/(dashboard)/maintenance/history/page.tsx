import Link from "next/link";
import { pageUser, num, str, type SP } from "@/lib/page-auth";
import { formatDateTime, parseDateOnly } from "@/lib/dates";
import { listHistory } from "@/services/workorder.service";
import { equipmentOptions } from "@/services/equipment.service";
import { technicianOptions } from "@/services/admin.service";
import { Card, EmptyState, PageHeader } from "@/components/ui";

export const metadata = { title: "Lịch sử bảo trì" };

export default async function HistoryPage({ searchParams }: { searchParams: SP }) {
  const user = await pageUser("workorder:view");
  const from = str(searchParams.from);
  const to = str(searchParams.to);
  const equipmentId = num(searchParams.equipmentId);
  // Technician chỉ xem lịch sử của mình
  const technicianId = user.role === "Technician" ? user.technicianId ?? -1 : num(searchParams.technicianId);
  const [items, equipment, techs] = await Promise.all([
    listHistory({
      equipmentId,
      technicianId,
      from: from ? parseDateOnly(from) : undefined,
      to: to ? new Date(parseDateOnly(to).getTime() + 86_399_999) : undefined,
    }),
    equipmentOptions(),
    technicianOptions(),
  ]);

  return (
    <>
      <PageHeader title="Lịch sử bảo trì" crumbs={[{ label: "Bảo trì" }, { label: "Lịch sử" }]} />
      <Card>
        <form className="flex flex-wrap gap-2 mb-4">
          <select name="equipmentId" defaultValue={equipmentId ?? ""} className="input w-auto" aria-label="Thiết bị">
            <option value="">Tất cả thiết bị</option>
            {equipment.map((e) => <option key={e.id} value={e.id}>{e.code}</option>)}
          </select>
          {user.role !== "Technician" && (
            <select name="technicianId" defaultValue={technicianId ?? ""} className="input w-auto" aria-label="KTV">
              <option value="">Tất cả KTV</option>
              {techs.map((t) => <option key={t.id} value={t.id}>{t.user.fullName}</option>)}
            </select>
          )}
          <input type="date" name="from" defaultValue={from} className="input w-auto" aria-label="Từ ngày" />
          <input type="date" name="to" defaultValue={to} className="input w-auto" aria-label="Đến ngày" />
          <button className="btn-secondary">Lọc</button>
        </form>
        {items.length === 0 ? <EmptyState title="Không có bản ghi" /> : (
          <div className="overflow-x-auto">
            <table className="table">
              <thead><tr><th>Thời gian</th><th>Thiết bị</th><th>Work Order</th><th>Loại</th><th>KTV</th><th>Nội dung</th><th>Kết quả</th></tr></thead>
              <tbody>
                {items.map((h) => (
                  <tr key={h.id}>
                    <td className="whitespace-nowrap">{formatDateTime(h.createdAt)}</td>
                    <td>{h.workOrder.equipment.code}</td>
                    <td><Link className="link" href={`/maintenance/work-orders/${h.workOrderId}`}>{h.workOrder.code}</Link></td>
                    <td>{h.workOrder.type}</td>
                    <td>{h.technician.user.fullName}</td>
                    <td>{h.action}</td>
                    <td>{h.result ?? "—"}</td>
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
