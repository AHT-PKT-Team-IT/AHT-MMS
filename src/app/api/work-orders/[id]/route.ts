import { AppError, handle, ok, parseBody, clientIp } from "@/lib/api";
import { requireUser } from "@/lib/auth";
import { idParam, type IdCtx } from "@/lib/params";
import { workOrderTransitionSchema } from "@/validations";
import { getWorkOrder, transitionWorkOrder } from "@/services/workorder.service";
import { syncIncidentFromWorkOrder } from "@/services/incident.service";

export const dynamic = "force-dynamic";

export const GET = handle<IdCtx>(async (_req, ctx) => {
  const user = await requireUser("workorder:view");
  const wo = await getWorkOrder(idParam(ctx), user);
  if (!wo) throw new AppError(404, "Không tìm thấy Work Order.");
  return ok(wo);
});

/** Chuyển trạng thái: { action: assign|start|hold|resume|complete|verify|cancel, ... } */
export const POST = handle<IdCtx>(async (req, ctx) => {
  // Quyền chi tiết theo từng action (assign/verify/cancel chỉ Manager) được kiểm tra trong service
  const user = await requireUser("workorder:execute");
  const body = await parseBody(req, workOrderTransitionSchema);
  const id = idParam(ctx);
  const wo = await transitionWorkOrder(id, body, user, clientIp(req));
  await syncIncidentFromWorkOrder(id);
  return ok(wo);
});
