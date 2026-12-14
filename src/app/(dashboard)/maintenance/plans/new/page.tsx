import { pageUser, num, type SP } from "@/lib/page-auth";
import { prisma } from "@/lib/prisma";
import { toLocalDateString } from "@/lib/dates";
import { equipmentOptions } from "@/services/equipment.service";
import { PageHeader } from "@/components/ui";
import { PlanForm } from "@/features/maintenance/PlanForm";

export const metadata = { title: "Tạo kế hoạch" };

export default async function NewPlanPage({ searchParams }: { searchParams: SP }) {
  await pageUser("plan:manage");
  const [equipment, owners] = await Promise.all([
    equipmentOptions(),
    prisma.user.findMany({
      where: { isActive: true, role: { name: { in: ["Manager", "Technician"] } } },
      select: { id: true, fullName: true },
      orderBy: { fullName: "asc" },
    }),
  ]);
  return (
    <>
      <PageHeader title="Tạo kế hoạch bảo trì" crumbs={[{ href: "/maintenance/plans", label: "Kế hoạch" }, { label: "Tạo mới" }]} />
      <PlanForm
        equipment={equipment.map((e) => ({ id: e.id, label: `${e.code} – ${e.name}` }))}
        owners={owners.map((o) => ({ id: o.id, label: o.fullName }))}
        defaultEquipmentId={num(searchParams.equipmentId)}
        today={toLocalDateString()}
      />
    </>
  );
}
