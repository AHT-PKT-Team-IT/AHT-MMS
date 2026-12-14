"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut } from "next-auth/react";
import { useEffect, useState } from "react";
import clsx from "clsx";
import type { RoleName } from "@prisma/client";
import { can, type Permission } from "@/lib/rbac";
import { STATUS_LABEL } from "@/components/ui";

type NavItem = { label: string; href: string; perm?: Permission };
type NavGroup = { label: string; items: NavItem[] };

// Điều hướng theo mục 8.5
const NAV: NavGroup[] = [
  { label: "Dashboard", items: [{ label: "Tổng quan", href: "/", perm: "dashboard:view" }] },
  {
    label: "Thiết bị",
    items: [
      { label: "Danh sách thiết bị", href: "/equipment", perm: "equipment:view" },
      { label: "Danh mục & Vị trí", href: "/admin/catalog", perm: "catalog:manage" },
    ],
  },
  {
    label: "Bảo trì",
    items: [
      { label: "Kế hoạch", href: "/maintenance/plans", perm: "plan:view" },
      { label: "Lịch", href: "/maintenance/calendar", perm: "plan:view" },
      { label: "Work Orders", href: "/maintenance/work-orders", perm: "workorder:view" },
      { label: "Lịch sử", href: "/maintenance/history", perm: "workorder:view" },
    ],
  },
  {
    label: "Sự cố",
    items: [
      { label: "Danh sách sự cố", href: "/incidents" },
      { label: "Báo cáo sự cố mới", href: "/incidents/new", perm: "incident:create" },
    ],
  },
  { label: "Kỹ thuật viên", items: [{ label: "Danh sách & Khối lượng", href: "/technicians", perm: "technician:view" }] },
  { label: "Báo cáo", items: [{ label: "Báo cáo", href: "/reports", perm: "report:view" }] },
  {
    label: "Quản trị",
    items: [
      { label: "Người dùng", href: "/admin/users", perm: "admin:users" },
      { label: "Cấu hình", href: "/admin/settings", perm: "admin:settings" },
      { label: "Audit Logs", href: "/admin/audit", perm: "admin:audit" },
    ],
  },
];

type Me = { name: string; username: string; role: RoleName };

export function AppShell({ me, children }: { me: Me; children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const pathname = usePathname();
  useEffect(() => setOpen(false), [pathname]);

  const groups = NAV.map((g) => ({ ...g, items: g.items.filter((i) => !i.perm || can(me.role, i.perm)) })).filter((g) => g.items.length);

  const nav = (
    <nav aria-label="Điều hướng chính" className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
      {groups.map((g) => (
        <div key={g.label}>
          {!collapsed && <div className="px-2 mb-1 text-helper uppercase tracking-wide text-slate-400">{g.label}</div>}
          <ul className="space-y-0.5">
            {g.items.map((i) => {
              const active = i.href === "/" ? pathname === "/" : pathname.startsWith(i.href);
              return (
                <li key={i.href}>
                  <Link
                    href={i.href}
                    title={i.label}
                    aria-current={active ? "page" : undefined}
                    className={clsx(
                      "block rounded-ctl px-2 py-2 text-body",
                      active ? "bg-white/10 text-white font-medium" : "text-slate-300 hover:bg-white/5 hover:text-white",
                    )}
                  >
                    {collapsed ? i.label.slice(0, 2) : i.label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );

  return (
    <div className="min-h-screen lg:flex">
      {/* Sidebar desktop (≥1200px đầy đủ; tablet thu gọn) */}
      <aside className={clsx("hidden md:flex flex-col bg-navy text-white sticky top-0 h-screen shrink-0 transition-all", collapsed ? "w-[72px]" : "w-sidebar")}>
        <div className="h-topbar flex items-center justify-between px-4 border-b border-white/10">
          {!collapsed && <span className="font-semibold tracking-wide">MMS</span>}
          <button className="text-slate-300 hover:text-white text-helper" onClick={() => setCollapsed((c) => !c)} aria-label="Thu gọn menu">
            {collapsed ? "»" : "«"}
          </button>
        </div>
        {nav}
      </aside>

      {/* Drawer mobile */}
      {open && (
        <div className="fixed inset-0 z-40 md:hidden">
          <div className="absolute inset-0 bg-black/40" onClick={() => setOpen(false)} />
          <aside className="absolute left-0 top-0 h-full w-sidebar bg-navy text-white flex flex-col">
            <div className="h-topbar flex items-center px-4 border-b border-white/10 font-semibold">MMS</div>
            {nav}
          </aside>
        </div>
      )}

      <div className="flex-1 min-w-0 flex flex-col">
        <header className="h-topbar bg-surface border-b border-slate-200 flex items-center gap-3 px-4 md:px-6 sticky top-0 z-30">
          <button className="md:hidden btn-secondary btn-sm" onClick={() => setOpen(true)} aria-label="Mở menu">☰</button>
          <form action="/equipment" className="flex-1 max-w-md">
            <label htmlFor="global-search" className="sr-only">Tìm thiết bị</label>
            <input id="global-search" name="q" className="input" placeholder="Tìm thiết bị theo mã, tên, serial, IP…" />
          </form>
          <div className="ml-auto flex items-center gap-3">
            <NotificationBell />
            <UserMenu me={me} />
          </div>
        </header>
        <main className="p-4 md:p-6 flex-1">{children}</main>
      </div>
    </div>
  );
}

type Notif = { id: number; title: string; message: string | null; type: string; isRead: boolean; referenceType: string | null; referenceId: number | null; createdAt: string };

function notifHref(n: Notif) {
  switch (n.referenceType) {
    case "WorkOrder": return `/maintenance/work-orders/${n.referenceId}`;
    case "Incident": return `/incidents/${n.referenceId}`;
    case "MaintenancePlan": return `/maintenance/plans?highlight=${n.referenceId}`;
    default: return "#";
  }
}

function NotificationBell() {
  const [open, setOpen] = useState(false);
  const [data, setData] = useState<{ items: Notif[]; unread: number }>({ items: [], unread: 0 });

  async function load() {
    const res = await fetch("/api/notifications").then((r) => (r.ok ? r.json() : null)).catch(() => null);
    if (res?.data) setData(res.data);
  }
  useEffect(() => {
    load();
    const t = setInterval(load, 60_000);
    return () => clearInterval(t);
  }, []);

  async function markAll() {
    await fetch("/api/notifications", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ids: "all" }) });
    load();
  }

  return (
    <div className="relative">
      <button className="btn-secondary btn-sm relative" onClick={() => setOpen((o) => !o)} aria-label={`Thông báo, ${data.unread} chưa đọc`} aria-expanded={open}>
        Thông báo
        {data.unread > 0 && <span className="ml-1 rounded-full bg-danger text-white px-1.5 text-helper">{data.unread}</span>}
      </button>
      {open && (
        <div className="absolute right-0 mt-2 w-[360px] max-w-[90vw] card shadow-lg z-50">
          <div className="flex items-center justify-between px-3 py-2 border-b border-slate-200">
            <span className="font-medium">Thông báo</span>
            <button className="link text-helper" onClick={markAll}>Đánh dấu tất cả đã đọc</button>
          </div>
          <ul className="max-h-[420px] overflow-y-auto">
            {data.items.length === 0 && <li className="p-4 helper">Chưa có thông báo.</li>}
            {data.items.map((n) => (
              <li key={n.id} className={clsx("px-3 py-2 border-b border-slate-100", !n.isRead && "bg-blue-50/50")}>
                <Link href={notifHref(n)} onClick={() => setOpen(false)} className="block">
                  <div className="text-table font-medium">{n.title}</div>
                  {n.message && <div className="helper">{n.message}</div>}
                  <div className="helper mt-0.5">{STATUS_LABEL[n.type] ?? n.type} · {new Date(n.createdAt).toLocaleString("vi-VN")}</div>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

const ROLE_LABEL: Record<RoleName, string> = { Administrator: "Quản trị viên", Manager: "Quản lý", Technician: "Kỹ thuật viên", Reporter: "Người báo cáo" };

function UserMenu({ me }: { me: Me }) {
  return (
    <div className="flex items-center gap-3">
      <div className="hidden sm:block text-right leading-tight">
        <div className="text-table font-medium">{me.name}</div>
        <div className="helper">{ROLE_LABEL[me.role]}</div>
      </div>
      <button className="btn-secondary btn-sm" onClick={() => signOut({ callbackUrl: "/login" })}>Đăng xuất</button>
    </div>
  );
}
