import Link from "next/link";

export default function Forbidden() {
  return (
    <main className="min-h-screen flex items-center justify-center p-6">
      <div className="card p-8 max-w-md text-center">
        <h1 className="text-page">Không có quyền truy cập</h1>
        <p className="helper mt-2">Tài khoản của bạn không được phép xem trang này. Nếu cần quyền, hãy liên hệ Quản trị viên.</p>
        <Link href="/" className="btn-primary mt-6">Về trang chính</Link>
      </div>
    </main>
  );
}
