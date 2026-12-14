import Link from "next/link";
import { notFound } from "next/navigation";
import { pageUser } from "@/lib/page-auth";
import { can } from "@/lib/rbac";
import { formatDate, formatDateTime } from "@/lib/dates";
import { getWorkOrder } from "@/services/workorder.service";
import { technicianOptions } from "@/services/admin.service";
import { Badge, Card, DL, PageHeader } from "@/components/ui";
import { WorkOrderActions } from "@/features/maintenance/WorkOrderActions";
import { AttachmentList, AttachmentUpload } from "@/features/common/AttachmentUpload";

export const metadata = { title: "Work Order" };

export default async function WorkOrderDetailPage({ params }: { params: { id: string } }) {
  const user = await pageUser("workorder:view");
  const wo = await getWorkOrder(Number(params.id) || 0, user);
  if (!wo) notFound();
  const techs = can(user.role, "workorder:assign") ? await technicianOptions() : [];
  const checklist = Array.isArray(wo.plan?.checklist) ? (wo.plan!.checklist as unknown[]).map(String) : [];
  const isMine = user.role === "Manager" || (user.technicianId != null && user.technicianId === wo.technicianId);

  return (
    <>
      <PageHeader
        title={`${wo.code} – ${wo.title}`}
        crumbs={[{ href: "/maintenance/work-orders", label: "Work Orders" }, { label: wo.code }]}
      />
      <div className="grid lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          <Card title="Thao tác">
            <WorkOrderActions
              id={wo.id}
              status={wo.status}
              verified={!!wo.verifiedAt}
              checklist={checklist}
              technicians={techs.map((t) => ({ id: t.id, label: `${t.user.fullName} (${t.employeeCode})` }))}
              perms={{
                assign: can(user.role, "workorder:assign"),
                execute: can(user.role, "workorder:execute") && isMine,
                verify: can(user.role, "workorder:verify"),
                cancel: can(user.role, "workorder:cancel"),
              }}
            />
          </Card>
          <Card title="Nhật ký thực hiện">
            {wo.logs.length === 0 ? <p className="helper">Chưa có nhật ký.</p> : (
              <ol className="space-y-3">
                {wo.logs.map((l) => (
                  <li key={l.id} className="border-l-2 border-primary pl-3">
                    <div className="helper">{formatDateTime(l.createdAt)} · {l.technician.user.fullName}</div>
                    <div className="font-medium whitespace-pre-line">{l.action}</div>
                    {l.result && <div className="whitespace-pre-line">Kết quả: {l.result}</div>}
                    {l.cause && <div className="helper">Nguyên nhân: {l.cause}</div>}
                    {l.correctiveAction && <div className="helper">Khắc phục: {l.correctiveAction}</div>}
                    {l.materialsUsed && <div className="helper">Vật tư: {l.materialsUsed}</div>}
                  </li>
                ))}
              </ol>
            )}
          </Card>
          <Card title="Ảnh / tài liệu minh chứng" actions={isMine || can(user.role, "workorder:assign") ? <AttachmentUpload entityType="WorkOrder" entityId={wo.id} /> : undefined}>
            <AttachmentList items={wo.attachments} />
          </Card>
        </div>
        <Card title="Thông tin">
          <DL
            items={[
              ["Trạng thái", <span key="s"><Badge value={wo.status} />{wo.status === "Completed" && <span className="helper ml-2">{wo.verifiedAt ? `Đã xác nhận bởi ${wo.verifiedBy?.fullName}` : "Chờ Manager xác nhận"}</span>}</span>],
              ["Ưu tiên", <Badge key="p" value={wo.priority} />],
              ["Thiết bị", <Link key="e" className="link" href={`/equipment/${wo.equipmentId}`}>{wo.equipment.code} – {wo.equipment.name}</Link>],
              ["Vị trí", wo.equipment.location.name],
              ["Kế hoạch", wo.plan?.name],
              ["Kỳ bảo trì", formatDate(wo.planCycleDate)],
              ["Kỹ thuật viên", wo.technician?.user.fullName],
              ["Hạn xử lý", formatDate(wo.dueDate)],
              ["Bắt đầu", formatDateTime(wo.startedAt)],
              ["Hoàn thành", formatDateTime(wo.completedAt)],
              ["Người tạo", wo.createdBy.fullName],
              ["Mô tả", wo.description],
              ["Kết quả", wo.result],
              ["Lý do tạm dừng", wo.holdReason],
              ["Lý do hủy", wo.cancelReason],
              ["Sự cố liên quan", wo.incidents.length ? wo.incidents.map((i) => <Link key={i.id} className="link mr-2" href={`/incidents/${i.id}`}>{i.code}</Link>) : null],
            ]}
          />
        </Card>
      </div>
    </>
  );
}
