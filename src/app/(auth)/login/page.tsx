"use client";

import { signIn } from "next-auth/react";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";

function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const [error, setError] = useState<string>();
  const [pending, setPending] = useState(false);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    setPending(true);
    setError(undefined);
    const res = await signIn("credentials", {
      username: fd.get("username"),
      password: fd.get("password"),
      redirect: false,
    });
    setPending(false);
    // Thông báo chung, không tiết lộ tài khoản có tồn tại hay không (TC-01)
    if (!res || res.error) return setError("Tên đăng nhập hoặc mật khẩu không đúng, hoặc tài khoản đã bị khoá.");
    const cb = params.get("callbackUrl");
    router.push(cb && cb.startsWith("/") && !cb.startsWith("//") ? cb : "/");
    router.refresh();
  }

  return (
    <form onSubmit={onSubmit} className="card w-full max-w-sm p-6 space-y-4" noValidate>
      <div>
        <div className="text-helper uppercase tracking-wider text-ink-muted">Maintenance Management System</div>
        <h1 className="text-page mt-1">Đăng nhập</h1>
      </div>
      {error && <div role="alert" className="rounded-ctl border border-red-200 bg-red-50 px-3 py-2 text-danger">{error}</div>}
      <div>
        <label htmlFor="username" className="label">Tên đăng nhập *</label>
        <input id="username" name="username" className="input" autoComplete="username" required autoFocus />
      </div>
      <div>
        <label htmlFor="password" className="label">Mật khẩu *</label>
        <input id="password" name="password" type="password" className="input" autoComplete="current-password" required />
      </div>
      <button className="btn-primary w-full" disabled={pending}>{pending ? "Đang đăng nhập…" : "Đăng nhập"}</button>
      <p className="helper">Quên mật khẩu? Liên hệ Quản trị viên để được cấp lại.</p>
    </form>
  );
}

export default function LoginPage() {
  return (
    <main className="min-h-screen flex items-center justify-center bg-navy p-4">
      <Suspense>
        <LoginForm />
      </Suspense>
    </main>
  );
}
