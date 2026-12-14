import { pageUser } from "@/lib/page-auth";
import { prisma } from "@/lib/prisma";
import { APP_TZ, formatDateTime } from "@/lib/dates";
import { getThresholds } from "@/services/settings.service";
import { Badge, Card, PageHeader } from "@/components/ui";
import { ThresholdForm } from "@/features/admin/AdminForms";

export const metadata = { title: "Cấu hình" };

export default async function SettingsPage() {
  await pageUser("admin:settings");
  const [t, runs] = await Promise.all([
    getThresholds(),
    prisma.cronRun.findMany({ where: { job: "reminders" }, orderBy: { startedAt: "desc" }, take: 10 }),
  ]);
  return (
    <>
      <PageHeader title="Cấu hình hệ thống" crumbs={[{ label: "Quản trị" }, { label: "Cấu hình" }]} />
      <div className="space-y-6">
        <Card title="Ngưỡng cảnh báo bảo trì">
          <ThresholdForm upcoming={t.upcoming} approaching={t.approaching} />
          <p className="helper mt-3">Múi giờ tính ngày: {APP_TZ}. Đến hạn và quá hạn luôn được cảnh báo.</p>
        </Card>
        <Card title="Lịch sử chạy tác vụ nhắc lịch (Vercel Cron)">
          {runs.length === 0 ? <p className="helper">Chưa có lần chạy nào.</p> : (
            <table className="table">
              <thead><tr><th>Bắt đầu</th><th>Kết thúc</th><th>Kết quả</th><th>Tóm tắt</th></tr></thead>
              <tbody>
                {runs.map((r) => (
                  <tr key={r.id}>
                    <td>{formatDateTime(r.startedAt)}</td>
                    <td>{formatDateTime(r.finishedAt)}</td>
                    <td>{r.success ? <Badge value="Completed" label="Thành công" /> : <Badge value="Overdue" label="Lỗi" />}</td>
                    <td className="helper">{r.error ?? JSON.stringify(r.summary)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Card>
      </div>
    </>
  );
}
