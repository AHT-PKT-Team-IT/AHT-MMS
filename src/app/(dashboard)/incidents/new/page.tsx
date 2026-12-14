import { pageUser, num, type SP } from "@/lib/page-auth";
import { equipmentOptions } from "@/services/equipment.service";
import { PageHeader } from "@/components/ui";
import { IncidentForm } from "@/features/incidents/IncidentForm";

export const metadata = { title: "Báo sự cố" };

export default async function NewIncidentPage({ searchParams }: { searchParams: SP }) {
  await pageUser("incident:create");
  const equipment = await equipmentOptions();
  return (
    <>
      <PageHeader title="Báo sự cố" crumbs={[{ href: "/incidents", label: "Sự cố" }, { label: "Báo mới" }]} />
      <IncidentForm equipment={equipment.map((e) => ({ id: e.id, label: `${e.code} – ${e.name}` }))} defaultEquipmentId={num(searchParams.equipmentId)} />
    </>
  );
}
