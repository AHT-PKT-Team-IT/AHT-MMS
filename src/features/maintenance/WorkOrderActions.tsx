"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { api, FieldError, FormAlert } from "@/components/client";

type Props = {
  id: number;
  status: string;
  verified: boolean;
  checklist: string[];
  technicians: { id: number; label: string }[];
  perms: { assign: boolean; execute: boolean; verify: boolean; cancel: boolean };
};

/** Bảng thao tác theo state machine Work Order (mục 4.3) */
export function WorkOrderActions({ id, status, verified, checklist, technicians, perms }: Props) {
  const router = useRouter();
  const [mode, setMode] = useState<null | "assign" | "hold" | "complete" | "cancel" | "log">(null);
  const [error, setError] = useState<string>();
  const [fields, setFields] = useState<Record<string, string[]>>();
  const [busy, setBusy] = useState(false);
  const [checks, setChecks] = useState<boolean[]>(checklist.map(() => false));

  async function send(body: Record<string, unknown>, url = `/api/work-orders/${id}`) {
    setBusy(true); setError(undefined); setFields(undefined);
    const r = await api(url, "POST", body);
    setBusy(false);
    if (r.error) { setError(r.error); setFields(r.fields); return; }
    setMode(null);
    router.refresh();
  }
  function fd(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const o: Record<string, unknown> = {};
    new FormData(e.currentTarget).forEach((v, k) => { if (String(v).trim()) o[k] = String(v).trim(); });
    return o;
  }

  const open = ["Pending", "Assigned", "InProgress", "OnHold"].includes(status);

  return (
    <div className="space-y-3">
      <FormAlert error={error} />
      <div className="flex flex-wrap gap-2">
        {perms.assign && ["Pending", "Assigned", "OnHold"].includes(status) && (
          <button className="btn-secondary" onClick={() => setMode("assign")}>{status === "Pending" ? "Phân công" : "Đổi KTV"}</button>
        )}
        {perms.execute && status === "Assigned" && <button className="btn-primary" disabled={busy} onClick={() => send({ action: "start" })}>Bắt đầu</button>}
        {perms.execute && ["Assigned", "InProgress"].includes(status) && <button className="btn-secondary" onClick={() => setMode("hold")}>Tạm dừng</button>}
        {perms.execute && status === "OnHold" && <button className="btn-primary" disabled={busy} onClick={() => send({ action: "resume" })}>Tiếp tục</button>}
        {perms.execute && ["Assigned", "InProgress", "OnHold"].includes(status) && <button className="btn-secondary" onClick={() => setMode("log")}>Ghi nhật ký</button>}
        {perms.execute && status === "InProgress" && <button className="btn-primary" onClick={() => setMode("complete")}>Hoàn thành</button>}
        {perms.verify && status === "Completed" && !verified && (
          <button className="btn-primary" disabled={busy} onClick={() => confirm("Xác nhận Work Order đã hoàn thành? Lịch bảo trì kế tiếp sẽ được cập nhật.") && send({ action: "verify" })}>
            Xác nhận hoàn thành
          </button>
        )}
        {perms.cancel && open && <button className="btn-danger" onClick={() => setMode("cancel")}>Hủy phiếu</button>}
      </div>

      {mode === "assign" && (
        <form className="card p-3 grid sm:grid-cols-3 gap-2 items-end" onSubmit={(e) => send({ action: "assign", ...fd(e) })}>
          <div>
            <label className="label" htmlFor="technicianId">Kỹ thuật viên *</label>
            <select id="technicianId" name="technicianId" className="input" required>
              <option value="">— Chọn —</option>
              {technicians.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
            </select>
          </div>
          <div>
            <label className="label" htmlFor="dueDate">Hạn xử lý</label>
            <input id="dueDate" name="dueDate" type="date" className="input" />
          </div>
          <div className="flex gap-2"><button className="btn-primary" disabled={busy}>Giao việc</button><button type="button" className="btn-secondary" onClick={() => setMode(null)}>Hủy</button></div>
        </form>
      )}

      {(mode === "hold" || mode === "cancel") && (
        <form className="card p-3 space-y-2" onSubmit={(e) => send({ action: mode, ...fd(e) })}>
          <label className="label" htmlFor="reason">{mode === "hold" ? "Lý do tạm dừng *" : "Lý do hủy *"}</label>
          <textarea id="reason" name="reason" className="textarea" required minLength={3} />
          <FieldError fields={fields} name="reason" />
          <div className="flex gap-2"><button className={mode === "cancel" ? "btn-danger" : "btn-primary"} disabled={busy}>Xác nhận</button><button type="button" className="btn-secondary" onClick={() => setMode(null)}>Đóng</button></div>
        </form>
      )}

      {mode === "log" && (
        <form className="card p-3 space-y-2" onSubmit={(e) => send(fd(e), `/api/work-orders/${id}/logs`)}>
          <label className="label" htmlFor="action">Nội dung đã làm *</label>
          <textarea id="action" name="action" className="textarea" required />
          <label className="label" htmlFor="result">Kết quả / ghi chú</label>
          <input id="result" name="result" className="input" />
          <div className="flex gap-2"><button className="btn-primary" disabled={busy}>Lưu nhật ký</button><button type="button" className="btn-secondary" onClick={() => setMode(null)}>Đóng</button></div>
        </form>
      )}

      {mode === "complete" && (
        <form
          className="card p-3 space-y-3"
          onSubmit={(e) => send({ action: "complete", ...fd(e), checklist: checklist.map((item, i) => ({ item, done: checks[i] })) })}
        >
          {checklist.length > 0 && (
            <fieldset>
              <legend className="label">Checklist</legend>
              {checklist.map((c, i) => (
                <label key={i} className="flex items-center gap-2 py-0.5">
                  <input type="checkbox" checked={checks[i]} onChange={(e) => setChecks((s) => s.map((v, j) => (j === i ? e.target.checked : v)))} /> {c}
                </label>
              ))}
            </fieldset>
          )}
          <div>
            <label className="label" htmlFor="result">Kết quả *</label>
            <textarea id="result" name="result" className="textarea" required />
            <FieldError fields={fields} name="result" />
          </div>
          <div className="grid sm:grid-cols-2 gap-3">
            <div><label className="label" htmlFor="cause">Nguyên nhân</label><input id="cause" name="cause" className="input" /></div>
            <div><label className="label" htmlFor="correctiveAction">Hành động khắc phục</label><input id="correctiveAction" name="correctiveAction" className="input" /></div>
            <div><label className="label" htmlFor="materialsUsed">Vật tư thay thế</label><input id="materialsUsed" name="materialsUsed" className="input" /></div>
            <div className="grid grid-cols-2 gap-2">
              <div><label className="label" htmlFor="laborCost">Chi phí nhân công</label><input id="laborCost" name="laborCost" type="number" min={0} step="1000" className="input num" /></div>
              <div><label className="label" htmlFor="materialCost">Chi phí vật tư</label><input id="materialCost" name="materialCost" type="number" min={0} step="1000" className="input num" /></div>
            </div>
          </div>
          <div className="flex gap-2"><button className="btn-primary" disabled={busy}>Hoàn thành</button><button type="button" className="btn-secondary" onClick={() => setMode(null)}>Đóng</button></div>
        </form>
      )}
    </div>
  );
}
