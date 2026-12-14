import { AppError, handle, ok, parseBody, clientIp } from "@/lib/api";
import { requireUser } from "@/lib/auth";
import { idParam, type IdCtx } from "@/lib/params";
import { equipmentUpdateSchema } from "@/validations";
import { getEquipmentDetail, retireEquipment, updateEquipment } from "@/services/equipment.service";

export const dynamic = "force-dynamic";

export const GET = handle<IdCtx>(async (_req, ctx) => {
  await requireUser("equipment:view");
  const eq = await getEquipmentDetail(idParam(ctx));
  if (!eq) throw new AppError(404, "Không tìm thấy thiết bị.");
  return ok(eq);
});

export const PATCH = handle<IdCtx>(async (req, ctx) => {
  const user = await requireUser("equipment:manage");
  const body = await parseBody(req, equipmentUpdateSchema);
  return ok(await updateEquipment(idParam(ctx), body, user, clientIp(req)));
});

/** Soft delete: chuyển trạng thái Retired */
export const DELETE = handle<IdCtx>(async (req, ctx) => {
  const user = await requireUser("equipment:manage");
  return ok(await retireEquipment(idParam(ctx), user, clientIp(req)));
});
