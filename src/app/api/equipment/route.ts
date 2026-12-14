import { handle, ok, parseBody, clientIp } from "@/lib/api";
import { requireUser } from "@/lib/auth";
import { searchParams } from "@/lib/params";
import { equipmentCreateSchema, listQuerySchema } from "@/validations";
import { createEquipment, listEquipment } from "@/services/equipment.service";

export const dynamic = "force-dynamic";

export const GET = handle(async (req) => {
  await requireUser("equipment:view");
  const q = listQuerySchema.parse(searchParams(req));
  return ok(await listEquipment(q));
});

export const POST = handle(async (req) => {
  const user = await requireUser("equipment:manage");
  const body = await parseBody(req, equipmentCreateSchema);
  return ok(await createEquipment(body, user, clientIp(req)), 201);
});
