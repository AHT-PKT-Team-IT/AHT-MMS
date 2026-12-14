"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export function AttachmentUpload({ entityType, entityId }: { entityType: "Equipment" | "WorkOrder" | "Incident"; entityId: number }) {
  const router = useRouter();
  const [msg, setMsg] = useState<string>();
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    fd.set("entityType", entityType);
    fd.set("entityId", String(entityId));
    setBusy(true); setMsg(undefined);
    const res = await fetch("/api/attachments", { method: "POST", body: fd });
    const json = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) return setMsg(json.error ?? "Tải lên thất bại.");
    (e.target as HTMLFormElement).reset();
    setMsg("Đã tải lên.");
    router.refresh();
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-wrap items-center gap-2">
      <label className="sr-only" htmlFor={`file-${entityType}`}>Chọn tệp</label>
      <input id={`file-${entityType}`} type="file" name="file" required accept=".jpg,.jpeg,.png,.webp,.pdf,.docx,.xlsx,.txt" className="text-table" />
      <button className="btn-secondary btn-sm" disabled={busy}>{busy ? "Đang tải…" : "Tải lên"}</button>
      {msg && <span className="helper" role="status">{msg}</span>}
    </form>
  );
}

export function AttachmentList({ items }: { items: { id: number; originalFileName: string; url: string; sizeBytes: number; createdAt: Date }[] }) {
  if (items.length === 0) return <p className="helper">Chưa có tệp đính kèm.</p>;
  return (
    <ul className="divide-y divide-slate-100">
      {items.map((a) => (
        <li key={a.id} className="py-2 flex justify-between gap-3">
          <a className="link" href={a.url} target="_blank" rel="noopener noreferrer">{a.originalFileName}</a>
          <span className="helper tabular-nums">{(a.sizeBytes / 1024).toFixed(0)} KB</span>
        </li>
      ))}
    </ul>
  );
}
