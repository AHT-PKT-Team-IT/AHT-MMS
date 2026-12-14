import { pageUser, num, type SP } from "@/lib/page-auth";
import { formatDateTime } from "@/lib/dates";
import { listAuditLogs } from "@/services/audit.service";
import { Card, PageHeader, Pagination } from "@/components/ui";

export const metadata = { title: "Audit Logs" };

export default async function AuditPage({ searchParams }: { searchParams: SP }) {
  await pageUser("admin:audit");
  const res = await listAuditLogs(num(searchParams.page) ?? 1, 50);
  return (
    <>
      <PageHeader title="Audit Logs" crumbs={[{ label: "Quản trị" }, { label: "Audit Logs" }]} description="Nhật ký thao tác tạo, sửa, xoá mềm, phê duyệt và đóng phiếu" />
      <Card>
        <div className="overflow-x-auto">
          <table className="table">
            <thead><tr><th>Thời gian</th><th>Người dùng</th><th>Hành động</th><th>Đối tượng</th><th>ID</th><th>IP</th></tr></thead>
            <tbody>
              {res.items.map((a) => (
                <tr key={a.id}>
                  <td className="whitespace-nowrap">{formatDateTime(a.createdAt)}</td>
                  <td>{a.user?.fullName ?? "Hệ thống"}</td>
                  <td className="font-medium">{a.action}</td>
                  <td>{a.entityName}</td>
                  <td>{a.entityId}</td>
                  <td className="helper">{a.ipAddress ?? "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <Pagination page={res.page} pageSize={res.pageSize} total={res.total} baseHref={(p) => `/admin/audit?page=${p}`} />
      </Card>
    </>
  );
}
