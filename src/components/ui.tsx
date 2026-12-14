import Link from "next/link";
import clsx from "clsx";

// ---------- Badge trạng thái (mục 8.6) ----------
const TONE: Record<string, string> = {
  green: "bg-green-50 text-success border-green-200",
  amber: "bg-amber-50 text-warning border-amber-200",
  blue: "bg-blue-50 text-primary border-blue-200",
  gray: "bg-slate-100 text-slate-600 border-slate-200",
  red: "bg-red-50 text-danger border-red-200",
  neutral: "bg-slate-50 text-slate-500 border-slate-200",
};

const STATUS_TONE: Record<string, keyof typeof TONE> = {
  Operational: "green", Completed: "green", Resolved: "green", Active: "green", Closed: "neutral",
  Pending: "amber", Upcoming: "amber", Approaching: "amber", Assigned: "amber", Open: "amber", Medium: "amber",
  InProgress: "blue", UnderMaintenance: "blue", DueToday: "blue",
  OnHold: "gray", Paused: "gray", OutOfService: "gray", Low: "gray",
  Overdue: "red", Critical: "red", High: "red",
  Retired: "neutral", Cancelled: "neutral",
};

export const STATUS_LABEL: Record<string, string> = {
  Operational: "Hoạt động", UnderMaintenance: "Đang bảo trì", OutOfService: "Ngừng hoạt động", Retired: "Ngừng sử dụng",
  Pending: "Chờ xử lý", Assigned: "Đã giao", InProgress: "Đang thực hiện", OnHold: "Tạm dừng", Completed: "Hoàn thành", Cancelled: "Đã hủy",
  Open: "Mới", Resolved: "Đã xử lý", Closed: "Đã đóng",
  Active: "Đang áp dụng", Paused: "Tạm dừng",
  Low: "Thấp", Medium: "Trung bình", High: "Cao", Critical: "Nghiêm trọng",
  Upcoming: "Sắp đến hạn", Approaching: "Gần đến hạn", DueToday: "Đến hạn hôm nay", Overdue: "Quá hạn",
};

export function Badge({ value, label }: { value: string; label?: string }) {
  const tone = TONE[STATUS_TONE[value] ?? "gray"];
  return (
    <span className={clsx("inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-helper font-medium whitespace-nowrap", tone)}>
      <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-current" />
      {label ?? STATUS_LABEL[value] ?? value}
    </span>
  );
}

// ---------- Page header ----------
export function PageHeader({
  title, crumbs, actions, description,
}: { title: string; crumbs?: { href?: string; label: string }[]; actions?: React.ReactNode; description?: string }) {
  return (
    <div className="mb-6">
      {crumbs && (
        <nav aria-label="Breadcrumb" className="helper mb-1">
          {crumbs.map((c, i) => (
            <span key={i}>
              {c.href ? <Link className="hover:underline" href={c.href}>{c.label}</Link> : c.label}
              {i < crumbs.length - 1 && <span className="mx-1">/</span>}
            </span>
          ))}
        </nav>
      )}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-page text-ink">{title}</h1>
          {description && <p className="helper mt-1">{description}</p>}
        </div>
        {actions && <div className="flex gap-2">{actions}</div>}
      </div>
    </div>
  );
}

export function Card({ title, children, className, actions }: { title?: string; children: React.ReactNode; className?: string; actions?: React.ReactNode }) {
  return (
    <section className={clsx("card", className)}>
      {title && (
        <header className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
          <h2 className="text-section">{title}</h2>
          {actions}
        </header>
      )}
      <div className="p-4">{children}</div>
    </section>
  );
}

export function Kpi({ label, value, tone = "ink", href }: { label: string; value: number | string; tone?: "ink" | "success" | "warning" | "danger" | "primary"; href?: string }) {
  const color = { ink: "text-ink", success: "text-success", warning: "text-warning", danger: "text-danger", primary: "text-primary" }[tone];
  const body = (
    <div className="card p-4 h-full hover:border-slate-300">
      <div className="helper">{label}</div>
      <div className={clsx("mt-1 text-[28px] font-semibold tabular-nums", color)}>{value}</div>
    </div>
  );
  return href ? <Link href={href}>{body}</Link> : body;
}

export function EmptyState({ title, hint, action }: { title: string; hint?: string; action?: React.ReactNode }) {
  return (
    <div className="py-10 text-center">
      <div className="text-section text-ink">{title}</div>
      {hint && <p className="helper mt-1">{hint}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function Pagination({ page, pageSize, total, baseHref }: { page: number; pageSize: number; total: number; baseHref: (p: number) => string }) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  return (
    <div className="flex items-center justify-between pt-3 helper">
      <span>
        {total === 0 ? 0 : (page - 1) * pageSize + 1}–{Math.min(page * pageSize, total)} / {total} bản ghi
      </span>
      <div className="flex gap-2">
        {page > 1 && <Link className="btn-secondary btn-sm" href={baseHref(page - 1)}>← Trước</Link>}
        <span className="px-2 py-1">Trang {page}/{pages}</span>
        {page < pages && <Link className="btn-secondary btn-sm" href={baseHref(page + 1)}>Sau →</Link>}
      </div>
    </div>
  );
}

export function Tabs({ tabs, active, hrefFor }: { tabs: { key: string; label: string; count?: number }[]; active: string; hrefFor: (k: string) => string }) {
  return (
    <div role="tablist" className="flex gap-1 border-b border-slate-200 mb-4 overflow-x-auto">
      {tabs.map((t) => (
        <Link
          key={t.key}
          role="tab"
          aria-selected={t.key === active}
          href={hrefFor(t.key)}
          className={clsx(
            "px-3 py-2 -mb-px border-b-2 whitespace-nowrap",
            t.key === active ? "border-primary text-primary font-medium" : "border-transparent text-ink-muted hover:text-ink",
          )}
        >
          {t.label}
          {t.count !== undefined && <span className="ml-1 helper">({t.count})</span>}
        </Link>
      ))}
    </div>
  );
}

export function DL({ items }: { items: [string, React.ReactNode][] }) {
  return (
    <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3">
      {items.map(([k, v]) => (
        <div key={k}>
          <dt className="helper">{k}</dt>
          <dd className="mt-0.5">{v ?? "—"}</dd>
        </div>
      ))}
    </dl>
  );
}
