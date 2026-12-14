"use client";

import Link from "next/link";
import { useState } from "react";
import { FieldError, FormAlert, useApiForm } from "@/components/client";

type Opt = { id: number; label: string };

export function PlanForm({ equipment, owners, defaultEquipmentId, today }: { equipment: Opt[]; owners: Opt[]; defaultEquipmentId?: number; today: string }) {
  const [checklist, setChecklist] = useState("");
  const { onSubmit, pending, error, fields, onChange } = useApiForm({
    url: "/api/maintenance-plans",
    transform: (o) => ({
      ...o,
      checklist: checklist.split("\n").map((s) => s.trim()).filter(Boolean),
    }),
    onSuccess: () => "/maintenance/plans",
  });

  return (
    <form onSubmit={onSubmit} onChange={onChange} className="space-y-6 max-w-3xl" noValidate>
      <FormAlert error={error} />
      <fieldset className="card p-4">
        <legend className="text-section px-1">Thiết bị & kế hoạch</legend>
        <div className="grid sm:grid-cols-2 gap-4 mt-2">
          <div className="sm:col-span-2">
            <label className="label" htmlFor="equipmentId">Thiết bị *</label>
            <select id="equipmentId" name="equipmentId" className="input" defaultValue={defaultEquipmentId ?? ""} required>
              <option value="">— Chọn thiết bị —</option>
              {equipment.map((e) => <option key={e.id} value={e.id}>{e.label}</option>)}
            </select>
            <FieldError fields={fields} name="equipmentId" />
          </div>
          <div className="sm:col-span-2">
            <label className="label" htmlFor="name">Tên kế hoạch *</label>
            <input id="name" name="name" className="input" required placeholder="VD: Vệ sinh và kiểm tra định kỳ" />
            <FieldError fields={fields} name="name" />
          </div>
          <div className="sm:col-span-2">
            <label className="label" htmlFor="description">Mô tả</label>
            <textarea id="description" name="description" className="textarea" />
          </div>
        </div>
      </fieldset>

      <fieldset className="card p-4">
        <legend className="text-section px-1">Lịch</legend>
        <div className="grid sm:grid-cols-2 gap-4 mt-2">
          <div>
            <label className="label" htmlFor="frequencyValue">Chu kỳ *</label>
            <div className="flex gap-2">
              <input id="frequencyValue" name="frequencyValue" type="number" min={1} defaultValue={1} className="input w-24" required />
              <select name="frequencyType" className="input" defaultValue="Month" aria-label="Đơn vị chu kỳ">
                <option value="Day">Ngày</option><option value="Week">Tuần</option><option value="Month">Tháng</option>
                <option value="Quarter">Quý</option><option value="Year">Năm</option><option value="Custom">Tùy chỉnh (ngày)</option>
              </select>
            </div>
            <FieldError fields={fields} name="frequencyValue" />
          </div>
          <div>
            <label className="label" htmlFor="scheduleMode">Cách tính ngày kế tiếp</label>
            <select id="scheduleMode" name="scheduleMode" className="input" defaultValue="FromCompletion">
              <option value="FromCompletion">Từ ngày hoàn thành được xác nhận</option>
              <option value="Fixed">Lịch cố định</option>
            </select>
            <p className="helper mt-1">Mặc định tính từ ngày hoàn thành để tránh dồn lịch khi công việc bị trễ.</p>
          </div>
          <div>
            <label className="label" htmlFor="startDate">Ngày bắt đầu *</label>
            <input id="startDate" name="startDate" type="date" className="input" defaultValue={today} required />
            <FieldError fields={fields} name="startDate" />
          </div>
          <div>
            <label className="label" htmlFor="nextDueDate">Ngày đến hạn đầu tiên</label>
            <input id="nextDueDate" name="nextDueDate" type="date" className="input" />
            <p className="helper mt-1">Để trống = ngày bắt đầu.</p>
          </div>
        </div>
      </fieldset>

      <fieldset className="card p-4">
        <legend className="text-section px-1">Người phụ trách & checklist</legend>
        <div className="grid gap-4 mt-2">
          <div>
            <label className="label" htmlFor="ownerId">Người phụ trách</label>
            <select id="ownerId" name="ownerId" className="input" defaultValue="">
              <option value="">— Tôi —</option>
              {owners.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
            </select>
          </div>
          <div>
            <label className="label" htmlFor="checklist">Checklist (mỗi dòng một mục)</label>
            <textarea id="checklist" className="textarea" value={checklist} onChange={(e) => setChecklist(e.target.value)} placeholder={"Vệ sinh bụi\nKiểm tra quạt\nCập nhật firmware"} />
          </div>
        </div>
      </fieldset>

      <div className="flex gap-2">
        <button className="btn-primary" disabled={pending}>{pending ? "Đang lưu…" : "Lưu"}</button>
        <Link href="/maintenance/plans" className="btn-secondary">Hủy</Link>
      </div>
    </form>
  );
}
