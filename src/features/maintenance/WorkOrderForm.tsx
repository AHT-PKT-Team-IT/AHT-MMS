"use client";

import Link from "next/link";
import { FieldError, FormAlert, useApiForm } from "@/components/client";

type Opt = { id: number; label: string };

export function WorkOrderForm({ equipment, technicians, defaultEquipmentId }: { equipment: Opt[]; technicians: Opt[]; defaultEquipmentId?: number }) {
  const { onSubmit, pending, error, fields, onChange } = useApiForm<{ id: number }>({
    url: "/api/work-orders",
    onSuccess: (d) => `/maintenance/work-orders/${d.id}`,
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
          <input id="title" name="title" className="input" required maxLength={150} />
          <FieldError fields={fields} name="title" />
        </div>
        <div>
          <label className="label" htmlFor="type">Loại việc *</label>
          <select id="type" name="type" className="input" defaultValue="Corrective">
            <option value="Preventive">Bảo trì định kỳ</option>
            <option value="Corrective">Sửa chữa</option>
            <option value="Inspection">Kiểm tra</option>
            <option value="Other">Khác</option>
          </select>
        </div>
        <div>
          <label className="label" htmlFor="priority">Mức ưu tiên</label>
          <select id="priority" name="priority" className="input" defaultValue="Medium">
            <option value="Low">Thấp</option><option value="Medium">Trung bình</option><option value="High">Cao</option><option value="Critical">Nghiêm trọng</option>
          </select>
        </div>
        <div>
          <label className="label" htmlFor="technicianId">Kỹ thuật viên</label>
          <select id="technicianId" name="technicianId" className="input" defaultValue="">
            <option value="">— Chưa phân công —</option>
            {technicians.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="dueDate">Hạn xử lý</label>
          <input id="dueDate" name="dueDate" type="date" className="input" />
        </div>
        <div className="sm:col-span-2">
          <label className="label" htmlFor="description">Mô tả</label>
          <textarea id="description" name="description" className="textarea" />
        </div>
      </div>
      <div className="flex gap-2">
        <button className="btn-primary" disabled={pending}>{pending ? "Đang lưu…" : "Tạo Work Order"}</button>
        <Link href="/maintenance/work-orders" className="btn-secondary">Hủy</Link>
      </div>
    </form>
  );
}
