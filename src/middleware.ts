import { withAuth } from "next-auth/middleware";
import { NextResponse } from "next/server";

/**
 * Chặn truy cập khi chưa đăng nhập và chặn sớm khu vực quản trị.
 * Đây là lớp bảo vệ đầu tiên; mọi Route Handler/Service vẫn kiểm tra quyền lại (mục 2.1, 10).
 */
export default withAuth(
  function middleware(req) {
    const role = req.nextauth.token?.role;
    const path = req.nextUrl.pathname;
    if ((path.startsWith("/admin") || path.startsWith("/api/admin")) && role !== "Administrator") {
      if (path.startsWith("/api/")) return NextResponse.json({ error: "Không có quyền truy cập." }, { status: 403 });
      return NextResponse.redirect(new URL("/forbidden", req.url));
    }
    return NextResponse.next();
  },
  {
    pages: { signIn: "/login" },
    // Trang giao diện: redirect về /login. API: để Route Handler trả 401 JSON.
    callbacks: { authorized: ({ token, req }) => !!token || req.nextUrl.pathname.startsWith("/api/") },
  },
);

export const config = {
  // Bỏ qua: trang đăng nhập, Auth.js, cron (tự xác thực bằng CRON_SECRET), tài nguyên tĩnh
  matcher: ["/((?!login|api/auth|api/cron|_next/static|_next/image|favicon.ico|forbidden).*)"],
};
