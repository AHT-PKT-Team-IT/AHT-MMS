import type { WorkOrderStatus } from "@prisma/client";
import { handle, ok, parseBody, clientIp } from "@/lib/api";
import { requireUser } from "@/lib/auth";
import { searchParams } from "@/lib/params";
import { workOrderCreateSchema } from "@/validations";
import { createWorkOrder, listWorkOrders } from "@/services/workorder.service";

export const dynamic = "force-dynamic";

export const GET = handle(async (req) => {
  const user = await requireUser("workorder:view");
  const sp = searchParams(req);
  return ok(
    await listWorkOrders({
      user,
      status: sp.status as WorkOrderStatus | undefined,
      technicianId: sp.technicianId ? Number(sp.technicianId) : undefined,
      equipmentId: sp.equipmentId ? Number(sp.equipmentId) : undefined,
      overdueOnly: sp.overdue === "1",
    }),
  );
});

export const POST = handle(async (req) => {
  const user = await requireUser("workorder:create");
  const body = await parseBody(req, workOrderCreateSchema);
  return ok(await createWorkOrder(body, user, clientIp(req)), 201);
});
