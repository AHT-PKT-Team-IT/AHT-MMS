import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "MMS – Maintenance Management System", template: "%s · MMS" },
  description: "Hệ thống quản lý bảo trì thiết bị",
  robots: { index: false, follow: false },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="vi">
      <body>{children}</body>
    </html>
  );
}
