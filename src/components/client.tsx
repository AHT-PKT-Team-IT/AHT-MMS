"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

export type ApiResult<T> = { data?: T; error?: string; fields?: Record<string, string[]> };

/** Gọi API JSON; trả lỗi thân thiện thay vì throw */
export async function api<T = unknown>(url: string, method: string, body?: unknown): Promise<ApiResult<T>> {
  try {
    const res = await fetch(url, {
      method,
      headers: body !== undefined ? { "Content-Type": "application/json" } : undefined,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) return { error: json.error ?? `Lỗi ${res.status}`, fields: json.fields };
    return { data: json.data as T };
  } catch {
    return { error: "Không kết nối được máy chủ. Kiểm tra mạng và thử lại." };
  }
}

/** Form data -> object (bỏ trường rỗng) */
export function formToObject(form: HTMLFormElement): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  new FormData(form).forEach((v, k) => {
    if (typeof v === "string" && v.trim() !== "") out[k] = v.trim();
  });
  return out;
}

export function FieldError({ fields, name }: { fields?: Record<string, string[]>; name: string }) {
  const msg = fields?.[name]?.[0];
  return msg ? <p className="field-error" role="alert">{msg}</p> : null;
}

export function FormAlert({ error }: { error?: string }) {
  if (!error) return null;
  return (
    <div role="alert" className="mb-4 rounded-ctl border border-red-200 bg-red-50 px-3 py-2 text-danger">
      {error}
    </div>
  );
}

/** Cảnh báo khi rời trang có thay đổi chưa lưu (mục 8.8) */
export function useUnsavedGuard(dirty: boolean) {
  useEffect(() => {
    const h = (e: BeforeUnloadEvent) => {
      if (dirty) { e.preventDefault(); e.returnValue = ""; }
    };
    window.addEventListener("beforeunload", h);
    return () => window.removeEventListener("beforeunload", h);
  }, [dirty]);
}

/** Hook chung cho form submit tới API */
export function useApiForm<T = unknown>(opts: { url: string; method?: string; onSuccess?: (data: T) => string | void; transform?: (o: Record<string, unknown>) => unknown }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string>();
  const [fields, setFields] = useState<Record<string, string[]>>();
  const [dirty, setDirty] = useState(false);
  useUnsavedGuard(dirty);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setPending(true); setError(undefined); setFields(undefined);
    const obj = formToObject(e.currentTarget);
    const res = await api<T>(opts.url, opts.method ?? "POST", opts.transform ? opts.transform(obj) : obj);
    setPending(false);
    if (res.error) { setError(res.error); setFields(res.fields); return; }
    setDirty(false);
    const next = opts.onSuccess?.(res.data as T);
    if (next) router.push(next);
    router.refresh();
  }
  return { onSubmit, pending, error, fields, onChange: () => setDirty(true) };
}

export function ConfirmButton({ label, confirm, onConfirm, className = "btn-secondary btn-sm" }: { label: string; confirm: string; onConfirm: () => Promise<void>; className?: string }) {
  const [busy, setBusy] = useState(false);
  return (
    <button
      type="button"
      className={className}
      disabled={busy}
      onClick={async () => {
        if (!window.confirm(confirm)) return;
        setBusy(true);
        await onConfirm();
        setBusy(false);
      }}
    >
      {label}
    </button>
  );
}
