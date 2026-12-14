import Link from "next/link";
import { pageUser, num, str, type SP } from "@/lib/page-auth";
import { can } from "@/lib/rbac";
import { listEquipment } from "@/services/equipment.service";
import { categoryOptions, locationOptions } from "@/services/admin.service";
import { Badge, Card, EmptyState, PageHeader, Pagination, STATUS_LABEL } from "@/components/ui";

export const metadata = { title: "Thiết bị" };

export default async function EquipmentListPage({ searchParams }: { searchParams: SP }) {
  const user = await pageUser("equipment:view");
  const p = {
    q: str(searchParams.q),
    status: str(searchParams.status),
    categoryId: num(searchParams.categoryId),
    locationId: num(searchParams.locationId),
    sort: str(searchParams.sort),
    page: num(searchParams.page) ?? 1,
    pageSize: 20,
  };
  const [res, categories, locations] = await Promise.all([listEquipment(p), categoryOptions(), locationOptions()]);
  const qs = (page: number) => {
    const s = new URLSearchParams();
    Object.entries({ ...p, page }).forEach(([k, v]) => v && k !== "pageSize" && s.set(k, String(v)));
    return `/equipment?${s}`;
  };

  return (
    <>
      <PageHeader
        title="Thiết bị"
        crumbs={[{ label: "Thiết bị" }]}
        actions={can(user.role, "equipment:manage") && <Link href="/equipment/new" className="btn-primary">+ Thêm thiết bị</Link>}
      />
      <Card>
        <form className="grid sm:grid-cols-2 lg:grid-cols-6 gap-2 mb-4">
          <input name="q" defaultValue={p.q} className="input lg:col-span-2" placeholder="Tìm mã, tên, serial, IP…" aria-label="Tìm kiếm" />
          <select name="status" defaultValue={p.status ?? ""} className="input" aria-label="Trạng thái">
            <option value="">Đang dùng (trừ ngừng sử dụng)</option>
            {["Operational", "UnderMaintenance", "OutOfService", "Retired"].map((s) => <option key={s} value={s}>{STATUS_LABEL[s]}</option>)}
          </select>
          <select name="categoryId" defaultValue={p.categoryId ?? ""} className="input" aria-label="Loại">
            <option value="">Tất cả loại</option>
            {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
          <select name="locationId" defaultValue={p.locationId ?? ""} className="input" aria-label="Vị trí">
            <option value="">Tất cả vị trí</option>
            {locations.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
          <div className="flex gap-2">
            <select name="sort" defaultValue={p.sort ?? "code"} className="input" aria-label="Sắp xếp">
              <option value="code">Mã A→Z</option>
              <option value="name">Tên A→Z</option>
              <option value="newest">Mới nhất</option>
              <option value="status">Trạng thái</option>
            </select>
            <button className="btn-secondary">Lọc</button>
          </div>
        </form>

        {res.items.length === 0 ? (
          <EmptyState title="Không tìm thấy thiết bị" hint="Thử bỏ bớt bộ lọc hoặc thêm thiết bị mới." />
        ) : (
          <>
            {/* Desktop/tablet: bảng cuộn ngang; mobile: card */}
            <div className="hidden md:block overflow-x-auto">
              <table className="table">
                <thead>
                  <tr><th>Mã</th><th>Tên</th><th>Loại</th><th>Vị trí</th><th>Hãng / Model</th><th>Serial</th><th>IP</th><th>Trạng thái</th></tr>
                </thead>
                <tbody>
                  {res.items.map((e) => (
                    <tr key={e.id}>
                      <td><Link href={`/equipment/${e.id}`} className="link font-medium">{e.code}</Link></td>
                      <td>{e.name}</td>
                      <td>{e.category.name}</td>
                      <td>{e.location.name}</td>
                      <td>{[e.manufacturer, e.model].filter(Boolean).join(" / ") || "—"}</td>
                      <td>{e.serialNumber ?? "—"}</td>
                      <td className="tabular-nums">{e.ipAddress ?? "—"}</td>
                      <td><Badge value={e.status} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <ul className="md:hidden space-y-2">
              {res.items.map((e) => (
                <li key={e.id} className="card p-3">
                  <Link href={`/equipment/${e.id}`} className="link font-medium">{e.code}</Link> · {e.name}
                  <div className="helper mt-1">{e.category.name} · {e.location.name}</div>
                  <div className="mt-2"><Badge value={e.status} /></div>
                </li>
              ))}
            </ul>
            <Pagination page={res.page} pageSize={res.pageSize} total={res.total} baseHref={qs} />
          </>
        )}
      </Card>
    </>
  );
}
