"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { api, FieldError, FormAlert, useApiForm } from "@/components/client";

export function UserCreateForm() {
  const [role, setRole] = useState("Reporter");
  const { onSubmit, pending, error, fields, onChange } = useApiForm({ url: "/api/admin/users" });
  return (
    <form onSubmit={onSubmit} onChange={onChange} className="grid sm:grid-cols-2 gap-3" noValidate>
      <div className="sm:col-span-2"><FormAlert error={error} /></div>
      <div><label className="label" htmlFor="username">Tên đăng nhập *</label><input id="username" name="username" className="input" required /><FieldError fields={fields} name="username" /></div>
      <div><label className="label" htmlFor="fullName">Họ tên *</label><input id="fullName" name="fullName" className="input" required /><FieldError fields={fields} name="fullName" /></div>
      <div><label className="label" htmlFor="email">Email</label><input id="email" name="email" type="email" className="input" /><FieldError fields={fields} name="email" /></div>
      <div>
        <label className="label" htmlFor="role">Vai trò *</label>
        <select id="role" name="role" className="input" value={role} onChange={(e) => setRole(e.target.value)}>
          <option value="Reporter">Người báo cáo</option><option value="Technician">Kỹ thuật viên</option>
          <option value="Manager">Quản lý</option><option value="Administrator">Quản trị viên</option>
        </select>
      </div>
      {role === "Technician" && (
        <>
          <div><label className="label" htmlFor="employeeCode">Mã nhân viên *</label><input id="employeeCode" name="employeeCode" className="input" /><FieldError fields={fields} name="employeeCode" /></div>
          <div><label className="label" htmlFor="department">Bộ phận</label><input id="department" name="department" className="input" /></div>
        </>
      )}
      <div className="sm:col-span-2">
        <label className="label" htmlFor="password">Mật khẩu tạm *</label>
        <input id="password" name="password" type="password" className="input" autoComplete="new-password" required />
        <p className="helper mt-1">Tối thiểu 12 ký tự, có chữ hoa, chữ thường và chữ số.</p>
        <FieldError fields={fields} name="password" />
      </div>
      <div><button className="btn-primary" disabled={pending}>{pending ? "Đang tạo…" : "Tạo tài khoản"}</button></div>
    </form>
  );
}

export function UserActiveToggle({ id, isActive }: { id: number; isActive: boolean }) {
  const router = useRouter();
  return (
    <button
      className="btn-secondary btn-sm"
      onClick={async () => {
        if (!confirm(isActive ? "Khoá tài khoản này?" : "Mở khoá tài khoản này?")) return;
        const r = await api(`/api/admin/users/${id}`, "PATCH", { isActive: !isActive });
        if (r.error) alert(r.error);
        router.refresh();
      }}
    >
      {isActive ? "Khoá" : "Mở khoá"}
    </button>
  );
}

type EditableUser = { id: number; username: string; fullName: string; email: string | null };

/** Sửa thông tin + đặt lại mật khẩu cho 1 tài khoản (dùng <dialog> native) */
export function UserEditDialog({ user }: { user: EditableUser }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [msg, setMsg] = useState<string>();
  const info = useApiForm({ url: `/api/admin/users/${user.id}`, method: "PUT", onSuccess: () => { setMsg("Đã lưu thông tin."); } });
  const pwdForm = useRef<HTMLFormElement>(null);
  const [mismatch, setMismatch] = useState(false);
  const pwd = useApiForm({ url: `/api/admin/users/${user.id}/password`, onSuccess: () => { setMsg("Đã đặt lại mật khẩu."); pwdForm.current?.reset(); } });
  const id = (n: string) => `${n}-${user.id}`;

  return (
    <>
      <button className="btn-secondary btn-sm" onClick={() => { setMsg(undefined); ref.current?.showModal(); }}>Sửa</button>
      <dialog ref={ref} className="card w-[480px] max-w-[95vw] p-0 backdrop:bg-black/40" aria-labelledby={id("title")}>
        <header className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
          <h2 id={id("title")} className="text-section">Tài khoản: {user.username}</h2>
          <button className="btn-secondary btn-sm" onClick={() => ref.current?.close()} aria-label="Đóng">✕</button>
        </header>
        <div className="p-4 space-y-6">
          {msg && <p className="helper text-green-700" role="status">{msg}</p>}

          <form onSubmit={info.onSubmit} onChange={info.onChange} className="space-y-3" noValidate>
            <h3 className="font-medium">Thông tin</h3>
            <FormAlert error={info.error} />
            <div><label className="label" htmlFor={id("fullName")}>Họ tên *</label><input id={id("fullName")} name="fullName" className="input" defaultValue={user.fullName} required /><FieldError fields={info.fields} name="fullName" /></div>
            <div><label className="label" htmlFor={id("email")}>Email</label><input id={id("email")} name="email" type="email" className="input" defaultValue={user.email ?? ""} /><FieldError fields={info.fields} name="email" /></div>
            <button className="btn-primary" disabled={info.pending}>{info.pending ? "Đang lưu…" : "Lưu thông tin"}</button>
          </form>

          <form
            ref={pwdForm}
            onSubmit={(e) => {
              const fd = new FormData(e.currentTarget);
              const bad = fd.get("password") !== fd.get("confirmPassword");
              setMismatch(bad);
              if (bad) { e.preventDefault(); return; }
              pwd.onSubmit(e);
            }}
            onChange={() => { pwd.onChange(); setMismatch(false); }}
            className="space-y-3 border-t border-slate-200 pt-4"
            noValidate
          >
            <h3 className="font-medium">Đặt lại mật khẩu</h3>
            <FormAlert error={pwd.error} />
            <div>
              <label className="label" htmlFor={id("password")}>Mật khẩu mới *</label>
              <input id={id("password")} name="password" type="password" className="input" autoComplete="new-password" required />
              <p className="helper mt-1">Tối thiểu 12 ký tự, có chữ hoa, chữ thường và chữ số.</p>
              <FieldError fields={pwd.fields} name="password" />
            </div>
            <div>
              <label className="label" htmlFor={id("confirmPassword")}>Xác nhận mật khẩu mới *</label>
              <input id={id("confirmPassword")} name="confirmPassword" type="password" className="input" autoComplete="new-password" required aria-invalid={mismatch || undefined} />
              <FieldError fields={mismatch ? { confirmPassword: ["Mật khẩu xác nhận không khớp"] } : pwd.fields} name="confirmPassword" />
            </div>
            <button className="btn-primary" disabled={pwd.pending}>{pwd.pending ? "Đang đặt lại…" : "Đặt lại mật khẩu"}</button>
          </form>
        </div>
      </dialog>
    </>
  );
}

export function CatalogForm({ kind }: { kind: "category" | "location" }) {
  const { onSubmit, pending, error, fields } = useApiForm({ url: "/api/admin/catalog", transform: (o) => ({ ...o, kind }) });
  return (
    <form onSubmit={onSubmit} className="flex flex-wrap gap-2 items-start">
      <div className="flex-1 min-w-[200px]">
        <label className="sr-only" htmlFor={`name-${kind}`}>Tên</label>
        <input id={`name-${kind}`} name="name" className="input" required placeholder={kind === "category" ? "Tên loại thiết bị mới" : "Tên vị trí mới"} />
        <FieldError fields={fields} name="name" />
      </div>
      {kind === "location" && <input name="description" className="input flex-1 min-w-[200px]" placeholder="Mô tả (tuỳ chọn)" aria-label="Mô tả" />}
      <button className="btn-primary" disabled={pending}>Thêm</button>
      <div className="w-full"><FormAlert error={error} /></div>
    </form>
  );
}

export function ThresholdForm({ upcoming, approaching }: { upcoming: number; approaching: number }) {
  const [msg, setMsg] = useState<string>();
  const { onSubmit, pending, error, fields } = useApiForm({ url: "/api/admin/settings", method: "PUT", onSuccess: () => { setMsg("Đã lưu."); } });
  return (
    <form onSubmit={onSubmit} className="grid sm:grid-cols-3 gap-3 items-end">
      <div className="sm:col-span-3"><FormAlert error={error} /></div>
      <div><label className="label" htmlFor="upcoming">Sắp đến hạn (ngày)</label><input id="upcoming" name="upcoming" type="number" min={1} max={60} defaultValue={upcoming} className="input" /><FieldError fields={fields} name="upcoming" /></div>
      <div><label className="label" htmlFor="approaching">Gần đến hạn (ngày)</label><input id="approaching" name="approaching" type="number" min={0} max={30} defaultValue={approaching} className="input" /><FieldError fields={fields} name="approaching" /></div>
      <div className="flex items-center gap-2"><button className="btn-primary" disabled={pending}>Lưu</button>{msg && <span className="helper" role="status">{msg}</span>}</div>
    </form>
  );
}
