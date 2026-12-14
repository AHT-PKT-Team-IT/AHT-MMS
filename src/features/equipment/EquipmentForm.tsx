"use client";

import Link from "next/link";
import { FieldError, FormAlert, useApiForm } from "@/components/client";

type Opt = { id: number; name: string };
type Initial = Partial<{
  id: number; code: string; name: string; categoryId: number; locationId: number; manufacturer: string | null; model: string | null;
  serialNumber: string | null; ipAddress: string | null; macAddress: string | null; purchaseDate: string | null; warrantyExpiry: string | null;
  status: string; notes: string | null;
}>;

export function EquipmentForm({ categories, locations, initial }: { categories: Opt[]; locations: Opt[]; initial?: Initial }) {
  const isEdit = !!initial?.id;
  const { onSubmit, pending, error, fields, onChange } = useApiForm<{ id: number }>({
    url: isEdit ? `/api/equipment/${initial!.id}` : "/api/equipment",
    method: isEdit ? "PATCH" : "POST",
    onSuccess: (d) => `/equipment/${d.id}`,
  });
  const v = initial ?? {};

  return (
    <form onSubmit={onSubmit} onChange={onChange} className="space-y-6 max-w-4xl" noValidate>
      <FormAlert error={error} />
      <fieldset className="card p-4">
        <legend className="text-section px-1">Thông tin thiết bị</legend>
        <div className="grid sm:grid-cols-2 gap-4 mt-2">
          <div>
            <label className="label" htmlFor="code">Mã thiết bị *</label>
            <input id="code" name="code" className="input" defaultValue={v.code} disabled={isEdit} required maxLength={50} placeholder="VD: PC-0001" />
            {isEdit && <p className="helper mt-1">Mã thiết bị không thể thay đổi.</p>}
            <FieldError fields={fields} name="code" />
          </div>
          <div>
            <label className="label" htmlFor="name">Tên thiết bị *</label>
            <input id="name" name="name" className="input" defaultValue={v.name} required maxLength={150} />
            <FieldError fields={fields} name="name" />
          </div>
          <div>
            <label className="label" htmlFor="categoryId">Loại *</label>
            <select id="categoryId" name="categoryId" className="input" defaultValue={v.categoryId ?? ""} required>
              <option value="">— Chọn loại —</option>
              {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
            <FieldError fields={fields} name="categoryId" />
          </div>
          <div>
            <label className="label" htmlFor="locationId">Vị trí *</label>
            <select id="locationId" name="locationId" className="input" defaultValue={v.locationId ?? ""} required>
              <option value="">— Chọn vị trí —</option>
              {locations.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
            <FieldError fields={fields} name="locationId" />
          </div>
          <div>
            <label className="label" htmlFor="manufacturer">Hãng</label>
            <input id="manufacturer" name="manufacturer" className="input" defaultValue={v.manufacturer ?? ""} />
          </div>
          <div>
            <label className="label" htmlFor="model">Model</label>
            <input id="model" name="model" className="input" defaultValue={v.model ?? ""} />
          </div>
          <div>
            <label className="label" htmlFor="serialNumber">Serial</label>
            <input id="serialNumber" name="serialNumber" className="input" defaultValue={v.serialNumber ?? ""} />
          </div>
          <div>
            <label className="label" htmlFor="status">Trạng thái</label>
            <select id="status" name="status" className="input" defaultValue={v.status ?? "Operational"}>
              <option value="Operational">Hoạt động</option>
              <option value="UnderMaintenance">Đang bảo trì</option>
              <option value="OutOfService">Ngừng hoạt động</option>
            </select>
          </div>
        </div>
      </fieldset>

      <fieldset className="card p-4">
        <legend className="text-section px-1">Mạng & mua sắm</legend>
        <div className="grid sm:grid-cols-2 gap-4 mt-2">
          <div>
            <label className="label" htmlFor="ipAddress">Địa chỉ IP</label>
            <input id="ipAddress" name="ipAddress" className="input" defaultValue={v.ipAddress ?? ""} placeholder="192.168.1.10" />
            <FieldError fields={fields} name="ipAddress" />
          </div>
          <div>
            <label className="label" htmlFor="macAddress">Địa chỉ MAC</label>
            <input id="macAddress" name="macAddress" className="input" defaultValue={v.macAddress ?? ""} placeholder="AA:BB:CC:DD:EE:FF" />
            <FieldError fields={fields} name="macAddress" />
          </div>
          <div>
            <label className="label" htmlFor="purchaseDate">Ngày mua</label>
            <input id="purchaseDate" name="purchaseDate" type="date" className="input" defaultValue={v.purchaseDate ?? ""} />
          </div>
          <div>
            <label className="label" htmlFor="warrantyExpiry">Hết bảo hành</label>
            <input id="warrantyExpiry" name="warrantyExpiry" type="date" className="input" defaultValue={v.warrantyExpiry ?? ""} />
          </div>
          <div className="sm:col-span-2">
            <label className="label" htmlFor="notes">Ghi chú</label>
            <textarea id="notes" name="notes" className="textarea" defaultValue={v.notes ?? ""} />
          </div>
        </div>
      </fieldset>

      <div className="flex gap-2">
        <button className="btn-primary" disabled={pending}>{pending ? "Đang lưu…" : "Lưu"}</button>
        <Link href={isEdit ? `/equipment/${initial!.id}` : "/equipment"} className="btn-secondary">Hủy</Link>
      </div>
    </form>
  );
}
