"use client";

export default function ErrorState({ error, reset }: { error: Error; reset: () => void }) {
  const msg = error.message?.includes("quyền") || error.message?.includes("được xem") ? error.message : "Không tải được dữ liệu. Vui lòng thử lại; nếu lỗi lặp lại, báo Quản trị viên.";
  return (
    <div className="card p-8 text-center">
      <h2 className="text-section">Đã xảy ra lỗi</h2>
      <p className="helper mt-2">{msg}</p>
      <button className="btn-primary mt-4" onClick={reset}>Thử lại</button>
    </div>
  );
}
