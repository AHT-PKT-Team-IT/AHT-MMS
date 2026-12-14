"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { api, FormAlert } from "@/components/client";

type Props = { id: number; status: string; priority: string; hasWorkOrder: boolean; technicians: { id: number; label: string }[] };

export function IncidentActions({ id, status, priority, hasWorkOrder, technicians }: Props) {
  const router = useRouter();
  const [mode, setMode] = useState<null | "wo" | "resolve">(null);
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);

  async function send(body: Record<string, unknown>) {
    setBusy(true); setError(undefined);
    const r = await api(`/api/incidents/${id}`, "PATCH", body);
    setBusy(false);
    if (r.error) return setError(r.error);
    setMode(null);
    router.refresh();
  }
  function fd(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const o: Record<string, unknown> = {};
    new FormData(e.currentTarget).forEach((v, k) => { if (String(v).trim()) o[k] = String(v).trim(); });
    return o;
  }
  if (status === "Closed") return <p className="helper">Sự cố đã đóng.</p>;

  return (
    <div className="space-y-3">
      <FormAlert error={error} />
      <div className="flex flex-wrap gap-2 items-center">
        <label className="text-table" htmlFor="triage">Mức độ:</label>
        <select id="triage" className="input w-auto" defaultValue={priority} onChange={(e) => send({ action: "triage", priority: e.target.value })} disabled={busy}>
          <option value="Low">Thấp</option><option value="Medium">Trung bình</option><option value="High">Cao</option><option value="Critical">Nghiêm trọng</option>
        </select>
        {!hasWorkOrder && status !== "Resolved" && <button className="btn-primary" onClick={() => setMode("wo")}>Tạo Work Order</button>}
        {["Open", "Assigned", "InProgress"].includes(status) && <button className="btn-secondary" onClick={() => setMode("resolve")}>Đánh dấu đã xử lý</button>}
        {status === "Resolved" && <button className="btn-primary" disabled={busy} onClick={() => confirm("Đóng sự cố này?") && send({ action: "close" })}>Đóng sự cố</button>}
      </div>

      {mode === "wo" && (
        <form className="card p-3 grid sm:grid-cols-3 gap-2 items-end" onSubmit={(e) => send({ action: "createWorkOrder", ...fd(e) })}>
          <div>
            <label className="label" htmlFor="technicianId">Giao cho</label>
            <select id="technicianId" name="technicianId" className="input">
              <option value="">— Chưa phân công —</option>
              {technicians.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
            </select>
          </div>
          <div><label className="label" htmlFor="dueDate">Hạn xử lý</label><input id="dueDate" name="dueDate" type="date" className="input" /></div>
          <div className="flex gap-2"><button className="btn-primary" disabled={busy}>Tạo</button><button type="button" className="btn-secondary" onClick={() => setMode(null)}>Hủy</button></div>
        </form>
      )}
      {mode === "resolve" && (
        <form className="card p-3 space-y-2" onSubmit={(e) => send({ action: "resolve", ...fd(e) })}>
          <label className="label" htmlFor="resolution">Kết quả xử lý *</label>
          <textarea id="resolution" name="resolution" className="textarea" required />
          <div className="flex gap-2"><button className="btn-primary" disabled={busy}>Lưu</button><button type="button" className="btn-secondary" onClick={() => setMode(null)}>Hủy</button></div>
        </form>
      )}
    </div>
  );
}
