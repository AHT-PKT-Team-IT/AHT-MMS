import Link from "next/link";
import { pageUser } from "@/lib/page-auth";
import { buildReport } from "@/services/report.service";
import { listTechnicians } from "@/services/admin.service";
import { Badge, Card, EmptyState, PageHeader } from "@/components/ui";

export const metadata = { title: "Kỹ thuật viên" };

export default async function TechniciansPage() {
  await pageUser("technician:view");
  const [techs, workload] = await Promise.all([listTechnicians(), buildReport("workload")]);
  const byCode = new Map(workload.rows.map((r) => [r.code as string, r]));

  return (
    <>
      <PageHeader title="Kỹ thuật viên" crumbs={[{ label: "Kỹ thuật viên" }]} description="Hồ sơ và khối lượng công việc" />
      <Card>
        {techs.length === 0 ? (
          <EmptyState title="Chưa có kỹ thuật viên" hint="Tạo tài khoản vai trò Kỹ thuật viên trong Quản trị › Người dùng." />
        ) : (
          <div className="overflow-x-auto">
            <table className="table">
              <thead>
                <tr><th>Mã NV</th><th>Họ tên</th><th>Bộ phận</th><th>Chuyên môn</th><th className="num">Đang mở</th><th className="num">Hoàn thành</th><th className="num">Quá hạn</th><th className="num">Đúng hạn</th><th>Tài khoản</th></tr>
              </thead>
              <tbody>
                {techs.map((t) => {
                  const w = byCode.get(t.employeeCode);
                  return (
                    <tr key={t.id}>
                      <td>{t.employeeCode}</td>
                      <td><Link className="link" href={`/maintenance/work-orders?technicianId=${t.id}`}>{t.user.fullName}</Link></td>
                      <td>{t.department ?? "—"}</td>
                      <td>{t.specialty ?? "—"}</td>
                      <td className="num">{t._count.workOrders}</td>
                      <td className="num">{String(w?.done ?? 0)}</td>
                      <td className="num">{String(w?.overdue ?? 0)}</td>
                      <td className="num">{String(w?.rate ?? "—")}</td>
                      <td>{t.user.isActive ? <Badge value="Active" label="Hoạt động" /> : <Badge value="Retired" label="Đã khoá" />}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </>
  );
}
