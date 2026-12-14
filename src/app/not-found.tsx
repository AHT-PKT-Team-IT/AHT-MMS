import Link from "next/link";

export default function NotFound() {
  return (
    <main className="min-h-[60vh] flex items-center justify-center p-6">
      <div className="card p-8 max-w-md text-center">
        <h1 className="text-page">Không tìm thấy</h1>
        <p className="helper mt-2">Bản ghi hoặc trang bạn tìm không tồn tại hoặc đã bị chuyển.</p>
        <Link href="/" className="btn-primary mt-6">Về trang chính</Link>
      </div>
    </main>
  );
}
