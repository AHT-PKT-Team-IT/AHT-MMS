import { pageUser } from "@/lib/page-auth";
import { formatDateTime } from "@/lib/dates";
import { listUsers } from "@/services/admin.service";
import { Badge, Card, PageHeader } from "@/components/ui";
import { UserActiveToggle, UserCreateForm, UserEditDialog } from "@/features/admin/AdminForms";

export const metadata = { title: "Người dùng" };

const ROLE: Record<string, string> = { Administrator: "Quản trị viên", Manager: "Quản lý", Technician: "Kỹ thuật viên", Reporter: "Người báo cáo" };

export default async function UsersPage() {
  const me = await pageUser("admin:users");
  const users = await listUsers();
  return (
    <>
      <PageHeader title="Người dùng" crumbs={[{ label: "Quản trị" }, { label: "Người dùng" }]} />
      <div className="grid xl:grid-cols-3 gap-6">
        <Card title="Danh sách" className="xl:col-span-2">
          <div className="overflow-x-auto">
            <table className="table">
              <thead><tr><th>Tên đăng nhập</th><th>Họ tên</th><th>Vai trò</th><th>Mã NV</th><th>Đăng nhập gần nhất</th><th>Trạng thái</th><th /></tr></thead>
              <tbody>
                {users.map((u) => (
                  <tr key={u.id}>
                    <td className="font-medium">{u.username}</td>
                    <td>{u.fullName}</td>
                    <td>{ROLE[u.role.name]}</td>
                    <td>{u.technician?.employeeCode ?? "—"}</td>
                    <td>{formatDateTime(u.lastLoginAt)}</td>
                    <td>{u.isActive ? <Badge value="Active" label="Hoạt động" /> : <Badge value="Retired" label="Đã khoá" />}</td>
                    <td>
                      <div className="flex gap-2 justify-end">
                        <UserEditDialog user={{ id: u.id, username: u.username, fullName: u.fullName, email: u.email }} />
                        {u.id !== me.id && <UserActiveToggle id={u.id} isActive={u.isActive} />}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
        <Card title="Tạo tài khoản">
          <UserCreateForm />
        </Card>
      </div>
    </>
  );
}
