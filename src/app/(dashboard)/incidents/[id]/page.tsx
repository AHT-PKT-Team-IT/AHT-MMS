import Link from "next/link";
import { notFound } from "next/navigation";
import { pageUser } from "@/lib/page-auth";
import { can } from "@/lib/rbac";
import { formatDateTime } from "@/lib/dates";
import { getIncident } from "@/services/incident.service";
import { technicianOptions } from "@/services/admin.service";
import { Badge, Card, DL, PageHeader } from "@/components/ui";
import { IncidentActions } from "@/features/incidents/IncidentActions";
import { AttachmentList, AttachmentUpload } from "@/features/common/AttachmentUpload";

export const metadata = { title: "Sự cố" };

export default async function IncidentDetailPage({ params }: { params: { id: string } }) {
  const user = await pageUser();
  const inc = await getIncident(Number(params.id) || 0, user);
  if (!inc) notFound();
  const manage = can(user.role, "incident:manage");
  const techs = manage ? await technicianOptions() : [];
  const canAttach = manage || inc.reportedById === user.id;

  return (
    <>
      <PageHeader title={`${inc.code} – ${inc.title}`} crumbs={[{ href: "/incidents", label: "Sự cố" }, { label: inc.code }]} />
      <div className="grid lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          {manage && (
            <Card title="Xử lý">
              <IncidentActions
                id={inc.id}
                status={inc.status}
                priority={inc.priority}
                hasWorkOrder={!!inc.workOrderId}
                technicians={techs.map((t) => ({ id: t.id, label: `${t.user.fullName} (${t.employeeCode})` }))}
              />
            </Card>
          )}
          <Card title="Mô tả">
            <p className="whitespace-pre-line">{inc.description}</p>
            {inc.resolution && (
              <div className="mt-4 rounded-ctl bg-green-50 border border-green-200 p-3">
                <div className="font-medium text-success">Kết quả xử lý</div>
                <p className="whitespace-pre-line">{inc.resolution}</p>
              </div>
            )}
          </Card>
          <Card title="Ảnh / tệp đính kèm" actions={canAttach && inc.status !== "Closed" ? <AttachmentUpload entityType="Incident" entityId={inc.id} /> : undefined}>
            <AttachmentList items={inc.attachments} />
          </Card>
        </div>
        <Card title="Thông tin">
          <DL
            items={[
              ["Trạng thái", <Badge key="s" value={inc.status} />],
              ["Mức độ", <Badge key="p" value={inc.priority} />],
              ["Thiết bị", can(user.role, "equipment:view") ? <Link key="e" className="link" href={`/equipment/${inc.equipmentId}`}>{inc.equipment.code} – {inc.equipment.name}</Link> : inc.equipment.code],
              ["Vị trí", inc.equipment.location.name],
              ["Người báo", inc.reportedBy.fullName],
              ["Thời điểm xảy ra", formatDateTime(inc.occurredAt)],
              ["Work Order", inc.workOrder ? (can(user.role, "workorder:view") ? <Link key="w" className="link" href={`/maintenance/work-orders/${inc.workOrder.id}`}>{inc.workOrder.code}</Link> : inc.workOrder.code) : null],
              ["KTV xử lý", inc.workOrder?.technician?.user.fullName],
              ["Đã xử lý lúc", formatDateTime(inc.resolvedAt)],
              ["Đóng lúc", formatDateTime(inc.closedAt)],
            ]}
          />
        </Card>
      </div>
    </>
  );
}
