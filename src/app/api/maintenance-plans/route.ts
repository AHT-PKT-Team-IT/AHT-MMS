import type { PlanStatus } from "@prisma/client";
import { handle, ok, parseBody, clientIp } from "@/lib/api";
import { requireUser } from "@/lib/auth";
import { searchParams } from "@/lib/params";
import { planCreateSchema } from "@/validations";
import { createPlan, listPlans } from "@/services/plan.service";

export const dynamic = "force-dynamic";

export const GET = handle(async (req) => {
  await requireUser("plan:view");
  const sp = searchParams(req);
  return ok(
    await listPlans({
      status: sp.status as PlanStatus | undefined,
      equipmentId: sp.equipmentId ? Number(sp.equipmentId) : undefined,
      ownerId: sp.ownerId ? Number(sp.ownerId) : undefined,
      locationId: sp.locationId ? Number(sp.locationId) : undefined,
    }),
  );
});

export const POST = handle(async (req) => {
  const user = await requireUser("plan:manage");
  const body = await parseBody(req, planCreateSchema);
  return ok(await createPlan(body, user, clientIp(req)), 201);
});
