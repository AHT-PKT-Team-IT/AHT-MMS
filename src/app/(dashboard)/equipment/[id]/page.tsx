import Link from "next/link";
import { notFound } from "next/navigation";
import { pageUser, str, type SP } from "@/lib/page-auth";
import { can } from "@/lib/rbac";
import { formatDate, formatDateTime } from "@/lib/dates";
import { getEquipmentDetail } from "@/services/equipment.service";
import { Badge, Card, DL, EmptyState, PageHeader, Tabs } from "@/components/ui";
import { RetireButton } from "@/features/common/RetireButton";
import { AttachmentList, AttachmentUpload } from "@/features/common/AttachmentUpload";

export const metadata = { title: "Chi tiết thiết bị" };

export default async function EquipmentDetailPage({ params, searchParams }: { params: { id: string }; searchParams: SP }) {
  const user = await pageUser("equipment:view");
  const eq = await getEquipmentDetail(Number(params.id) || 0);
  if (!eq) notFound();
  const tab = str(searchParams.tab) ?? "info";
  const manage = can(user.role, "equipment:manage") && eq.status !== "Retired";

  return (
    <>
      <PageHeader
        title={`${eq.code} – ${eq.name}`}
        crumbs={[{ href: "/equipment", label: "Thiết bị" }, { label: eq.code }]}
        actions={
          <>
            {can(user.role, "incident:create") && eq.status !== "Retired" && (
              <Link href={`/incidents/new?equipmentId=${eq.id}`} className="btn-secondary">Báo sự cố</Link>
            )}
            {manage && <Link href={`/equipment/${eq.id}/edit`} className="btn-primary">Sửa</Link>}
            {manage && (
              <RetireButton url={`/api/equipment/${eq.id}`} confirm={`Chuyển ${eq.code} sang "Ngừng sử dụng"? Các kế hoạch bảo trì của thiết bị cũng sẽ ngừng. Dữ liệu lịch sử được giữ nguyên.`} />
            )}
          </>
        }
      />
      <Tabs
        active={tab}
        hrefFor={(k) => `/equipment/${eq.id}?tab=${k}`}
        tabs={[
          { key: "info", label: "Thông tin" },
          { key: "plans", label: "Kế hoạch", count: eq.plans.length },
          { key: "wo", label: "Work Order", count: eq.workOrders.length },
          { key: "incidents", label: "Sự cố", count: eq.incidents.length },
          { key: "history", label: "Lịch sử", count: eq.history.length },
          { key: "files", label: "Tệp đính kèm", count: eq.attachments.length },
        ]}
      />

      {tab === "info" && (
        <Card>
          <DL
            items={[
              ["Trạng thái", <Badge key="s" value={eq.status} />],
              ["Loại", eq.category.name],
              ["Vị trí", eq.location.name],
              ["Hãng", eq.manufacturer],
              ["Model", eq.model],
              ["Serial", eq.serialNumber],
              ["IP", eq.ipAddress],
              ["MAC", eq.macAddress],
              ["Ngày mua", formatDate(eq.purchaseDate)],
              ["Hết bảo hành", formatDate(eq.warrantyExpiry)],
              ["Ghi chú", eq.notes],
              ["Tạo lúc", formatDateTime(eq.createdAt)],
            ]}
          />
        </Card>
      )}

      {tab === "plans" && (
        <Card actions={can(user.role, "plan:manage") && eq.status !== "Retired" ? <Link className="btn-primary btn-sm" href={`/maintenance/plans/new?equipmentId=${eq.id}`}>+ Kế hoạch</Link> : undefined} title="Kế hoạch bảo trì">
          {eq.plans.length === 0 ? <EmptyState title="Chưa có kế hoạch" /> : (
            <table className="table">
              <thead><tr><th>Tên</th><th>Chu kỳ</th><th>Lần cuối</th><th>Kế tiếp</th><th>Trạng thái</th></tr></thead>
              <tbody>
                {eq.plans.map((p) => (
                  <tr key={p.id}>
                    <td>{p.name}</td><td>{p.frequencyValue} {p.frequencyType}</td>
                    <td>{formatDate(p.lastMaintenanceDate)}</td><td>{formatDate(p.nextDueDate)}</td>
                    <td><Badge value={p.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Card>
      )}

      {tab === "wo" && (
        <Card title="Work Order">
          {eq.workOrders.length === 0 ? <EmptyState title="Chưa có Work Order" /> : (
            <table className="table">
              <thead><tr><th>Mã</th><th>Tiêu đề</th><th>KTV</th><th>Hạn</th><th>Trạng thái</th></tr></thead>
              <tbody>
                {eq.workOrders.map((w) => (
                  <tr key={w.id}>
                    <td><Link className="link" href={`/maintenance/work-orders/${w.id}`}>{w.code}</Link></td>
                    <td>{w.title}</td><td>{w.technician?.user.fullName ?? "—"}</td>
                    <td>{formatDate(w.dueDate)}</td><td><Badge value={w.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Card>
      )}

      {tab === "incidents" && (
        <Card title="Sự cố">
          {eq.incidents.length === 0 ? <EmptyState title="Chưa có sự cố" /> : (
            <table className="table">
              <thead><tr><th>Mã</th><th>Tiêu đề</th><th>Mức độ</th><th>Ngày</th><th>Trạng thái</th></tr></thead>
              <tbody>
                {eq.incidents.map((i) => (
                  <tr key={i.id}>
                    <td><Link className="link" href={`/incidents/${i.id}`}>{i.code}</Link></td>
                    <td>{i.title}</td><td><Badge value={i.priority} /></td>
                    <td>{formatDate(i.createdAt)}</td><td><Badge value={i.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Card>
      )}

      {tab === "history" && (
        <Card title="Lịch sử bảo trì">
          {eq.history.length === 0 ? <EmptyState title="Chưa có lịch sử" /> : (
            <ol className="space-y-3">
              {eq.history.map((h) => (
                <li key={h.id} className="border-l-2 border-primary pl-3">
                  <div className="helper">{formatDateTime(h.createdAt)} · {h.technician.user.fullName} · {h.workOrder.code}</div>
                  <div className="font-medium">{h.action}</div>
                  {h.result && <div>Kết quả: {h.result}</div>}
                  {h.correctiveAction && <div className="helper">Khắc phục: {h.correctiveAction}</div>}
                  {h.materialsUsed && <div className="helper">Vật tư: {h.materialsUsed}</div>}
                </li>
              ))}
            </ol>
          )}
        </Card>
      )}

      {tab === "files" && (
        <Card title="Tệp đính kèm" actions={manage ? <AttachmentUpload entityType="Equipment" entityId={eq.id} /> : undefined}>
          <AttachmentList items={eq.attachments} />
        </Card>
      )}
    </>
  );
}
