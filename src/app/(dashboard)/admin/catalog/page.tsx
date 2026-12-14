import { pageUser } from "@/lib/page-auth";
import { prisma } from "@/lib/prisma";
import { Card, PageHeader } from "@/components/ui";
import { CatalogForm } from "@/features/admin/AdminForms";

export const metadata = { title: "Danh mục & Vị trí" };

export default async function CatalogPage() {
  await pageUser("catalog:manage");
  const [categories, locations] = await Promise.all([
    prisma.category.findMany({ orderBy: { name: "asc" }, include: { _count: { select: { equipment: true } } } }),
    prisma.location.findMany({ orderBy: { name: "asc" }, include: { _count: { select: { equipment: true } } } }),
  ]);
  return (
    <>
      <PageHeader title="Danh mục & Vị trí" crumbs={[{ label: "Thiết bị" }, { label: "Danh mục & Vị trí" }]} />
      <div className="grid lg:grid-cols-2 gap-6">
        <Card title="Loại thiết bị">
          <CatalogForm kind="category" />
          <table className="table mt-4">
            <thead><tr><th>Tên</th><th className="num">Số thiết bị</th></tr></thead>
            <tbody>{categories.map((c) => <tr key={c.id}><td>{c.name}</td><td className="num">{c._count.equipment}</td></tr>)}</tbody>
          </table>
        </Card>
        <Card title="Vị trí">
          <CatalogForm kind="location" />
          <table className="table mt-4">
            <thead><tr><th>Tên</th><th>Mô tả</th><th className="num">Số thiết bị</th></tr></thead>
            <tbody>{locations.map((l) => <tr key={l.id}><td>{l.name}</td><td>{l.description ?? "—"}</td><td className="num">{l._count.equipment}</td></tr>)}</tbody>
          </table>
        </Card>
      </div>
    </>
  );
}
