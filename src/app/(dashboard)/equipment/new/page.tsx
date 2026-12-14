import { pageUser } from "@/lib/page-auth";
import { categoryOptions, locationOptions } from "@/services/admin.service";
import { PageHeader } from "@/components/ui";
import { EquipmentForm } from "@/features/equipment/EquipmentForm";

export const metadata = { title: "Thêm thiết bị" };

export default async function NewEquipmentPage() {
  await pageUser("equipment:manage");
  const [categories, locations] = await Promise.all([categoryOptions(), locationOptions()]);
  return (
    <>
      <PageHeader title="Thêm thiết bị" crumbs={[{ href: "/equipment", label: "Thiết bị" }, { label: "Thêm mới" }]} />
      <EquipmentForm categories={categories} locations={locations} />
    </>
  );
}
