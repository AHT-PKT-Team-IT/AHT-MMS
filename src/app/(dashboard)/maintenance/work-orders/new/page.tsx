import { pageUser, num, type SP } from "@/lib/page-auth";
import { equipmentOptions } from "@/services/equipment.service";
import { technicianOptions } from "@/services/admin.service";
import { PageHeader } from "@/components/ui";
import { WorkOrderForm } from "@/features/maintenance/WorkOrderForm";

export const metadata = { title: "Tạo Work Order" };

export default async function NewWorkOrderPage({ searchParams }: { searchParams: SP }) {
  await pageUser("workorder:create");
  const [equipment, techs] = await Promise.all([equipmentOptions(), technicianOptions()]);
  return (
    <>
      <PageHeader title="Tạo Work Order" crumbs={[{ href: "/maintenance/work-orders", label: "Work Orders" }, { label: "Tạo mới" }]} />
      <WorkOrderForm
        equipment={equipment.map((e) => ({ id: e.id, label: `${e.code} – ${e.name}` }))}
        technicians={techs.map((t) => ({ id: t.id, label: `${t.user.fullName} (${t.employeeCode})` }))}
        defaultEquipmentId={num(searchParams.equipmentId)}
      />
    </>
  );
}
