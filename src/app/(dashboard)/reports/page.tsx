import { pageUser, str, type SP } from "@/lib/page-auth";
import { can } from "@/lib/rbac";
import { parseDateOnly } from "@/lib/dates";
import { buildReport, type ReportKind } from "@/services/report.service";
import { Card, EmptyState, PageHeader, Tabs } from "@/components/ui";

export const metadata = { title: "Báo cáo" };

const KINDS: { key: ReportKind; label: string }[] = [
  { key: "equipment", label: "Thiết bị" },
  { key: "maintenance", label: "Bảo trì" },
  { key: "incidents", label: "Sự cố" },
  { key: "workload", label: "Khối lượng KTV" },
];

export default async function ReportsPage({ searchParams }: { searchParams: SP }) {
  const user = await pageUser("report:view");
  const kind = (KINDS.find((k) => k.key === str(searchParams.kind))?.key ?? "equipment") as ReportKind;
  const from = str(searchParams.from);
  const to = str(searchParams.to);
  const sheet = await buildReport(kind, {
    from: from ? parseDateOnly(from) : undefined,
    to: to ? new Date(parseDateOnly(to).getTime() + 86_399_999) : undefined,
  });
  const exportQs = new URLSearchParams({ kind, format: "xlsx", ...(from ? { from } : {}), ...(to ? { to } : {}) });
  const datedKinds: ReportKind[] = ["incidents", "workload"];

  return (
    <>
      <PageHeader
        title="Báo cáo"
        crumbs={[{ label: "Báo cáo" }]}
        actions={can(user.role, "report:export") && <a className="btn-primary" href={`/api/reports?${exportQs}`}>Xuất Excel</a>}
      />
      <Tabs active={kind} tabs={KINDS} hrefFor={(k) => `/reports?kind=${k}`} />
      <Card>
        {datedKinds.includes(kind) && (
          <form className="flex flex-wrap gap-2 mb-4">
            <input type="hidden" name="kind" value={kind} />
            <label className="sr-only" htmlFor="from">Từ ngày</label>
            <input id="from" type="date" name="from" defaultValue={from} className="input w-auto" />
            <label className="sr-only" htmlFor="to">Đến ngày</label>
            <input id="to" type="date" name="to" defaultValue={to} className="input w-auto" />
            <button className="btn-secondary">Áp dụng</button>
          </form>
        )}
        {sheet.rows.length === 0 ? <EmptyState title="Không có dữ liệu" /> : (
          <div className="overflow-x-auto">
            <table className="table">
              <thead><tr>{sheet.columns.map((c) => <th key={c.key}>{c.header}</th>)}</tr></thead>
              <tbody>
                {sheet.rows.map((r, i) => (
                  <tr key={i}>
                    {sheet.columns.map((c) => <td key={c.key} className={typeof r[c.key] === "number" ? "num" : undefined}>{String(r[c.key] ?? "")}</td>)}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <p className="helper mt-3">Xuất PDF: dùng chức năng In của trình duyệt (Ctrl+P → Lưu PDF) ở giai đoạn đầu; có thể bổ sung @react-pdf/renderer ở Phase 5.</p>
      </Card>
    </>
  );
}
