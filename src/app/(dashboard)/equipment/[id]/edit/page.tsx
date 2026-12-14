import { notFound } from "next/navigation";
import { pageUser } from "@/lib/page-auth";
import { dateOnlyString } from "@/lib/dates";
import { prisma } from "@/lib/prisma";
import { categoryOptions, locationOptions } from "@/services/admin.service";
import { PageHeader } from "@/components/ui";
import { EquipmentForm } from "@/features/equipment/EquipmentForm";

export const metadata = { title: "Sửa thiết bị" };

export default async function EditEquipmentPage({ params }: { params: { id: string } }) {
  await pageUser("equipment:manage");
  const eq = await prisma.equipment.findUnique({ where: { id: Number(params.id) || 0 } });
  if (!eq || eq.status === "Retired") notFound();
  const [categories, locations] = await Promise.all([categoryOptions(), locationOptions()]);
  return (
    <>
      <PageHeader
        title={`Sửa ${eq.code}`}
        crumbs={[{ href: "/equipment", label: "Thiết bị" }, { href: `/equipment/${eq.id}`, label: eq.code }, { label: "Sửa" }]}
      />
      <EquipmentForm
        categories={categories}
        locations={locations}
        initial={{
          ...eq,
          purchaseDate: eq.purchaseDate ? dateOnlyString(eq.purchaseDate) : null,
          warrantyExpiry: eq.warrantyExpiry ? dateOnlyString(eq.warrantyExpiry) : null,
        }}
      />
    </>
  );
}
