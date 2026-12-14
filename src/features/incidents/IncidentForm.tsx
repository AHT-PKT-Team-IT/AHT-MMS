"use client";

import Link from "next/link";
import { FieldError, FormAlert, useApiForm } from "@/components/client";

export function IncidentForm({ equipment, defaultEquipmentId }: { equipment: { id: number; label: string }[]; defaultEquipmentId?: number }) {
  const { onSubmit, pending, error, fields, onChange } = useApiForm<{ id: number }>({
    url: "/api/incidents",
    transform: (o) => ({ ...o, occurredAt: o.occurredAt ? new Date(String(o.occurredAt)).toISOString() : undefined }),
    onSuccess: (d) => `/incidents/${d.id}`,
  });
  return (
    <form onSubmit={onSubmit} onChange={onChange} className="card p-4 space-y-4 max-w-3xl" noValidate>
      <FormAlert error={error} />
      <div className="grid sm:grid-cols-2 gap-4">
        <div className="sm:col-span-2">
          <label className="label" htmlFor="equipmentId">Thiết bị *</label>
          <select id="equipmentId" name="equipmentId" className="input" defaultValue={defaultEquipmentId ?? ""} required>
            <option value="">— Chọn thiết bị —</option>
            {equipment.map((e) => <option key={e.id} value={e.id}>{e.label}</option>)}
          </select>
          <FieldError fields={fields} name="equipmentId" />
        </div>
        <div className="sm:col-span-2">
          <label className="label" htmlFor="title">Tiêu đề *</label>
          <input id="title" name="title" className="input" required maxLength={150} placeholder="VD: Máy in báo kẹt giấy liên tục" />
          <FieldError fields={fields} name="title" />
        </div>
        <div>
          <label className="label" htmlFor="priority">Mức độ</label>
          <select id="priority" name="priority" className="input" defaultValue="Medium">
            <option value="Low">Thấp – không ảnh hưởng vận hành</option>
            <option value="Medium">Trung bình – ảnh hưởng một phần</option>
            <option value="High">Cao – gián đoạn công việc</option>
            <option value="Critical">Nghiêm trọng – ngừng vận hành</option>
          </select>
        </div>
        <div>
          <label className="label" htmlFor="occurredAt">Thời điểm xảy ra</label>
          <input id="occurredAt" name="occurredAt" type="datetime-local" className="input" />
          <p className="helper mt-1">Để trống = bây giờ.</p>
        </div>
        <div className="sm:col-span-2">
          <label className="label" htmlFor="description">Mô tả chi tiết *</label>
          <textarea id="description" name="description" className="textarea" required placeholder="Hiện tượng, thông báo lỗi, đã thử làm gì…" />
          <FieldError fields={fields} name="description" />
        </div>
      </div>
      <p className="helper">Có thể đính kèm ảnh/tệp sau khi tạo sự cố.</p>
      <div className="flex gap-2">
        <button className="btn-primary" disabled={pending}>{pending ? "Đang gửi…" : "Gửi báo cáo"}</button>
        <Link href="/incidents" className="btn-secondary">Hủy</Link>
      </div>
    </form>
  );
}
