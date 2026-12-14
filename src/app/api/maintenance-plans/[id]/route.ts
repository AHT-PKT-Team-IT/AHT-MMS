import { AppError, handle, ok, clientIp } from "@/lib/api";
import { requireUser } from "@/lib/auth";
import { idParam, type IdCtx } from "@/lib/params";
import { planStatusSchema, planUpdateSchema } from "@/validations";
import { getPlan, setPlanStatus, updatePlan } from "@/services/plan.service";

export const dynamic = "force-dynamic";

export const GET = handle<IdCtx>(async (_req, ctx) => {
  await requireUser("plan:view");
  const plan = await getPlan(idParam(ctx));
  if (!plan) throw new AppError(404, "Không tìm thấy kế hoạch.");
  return ok(plan);
});

/** PATCH {status} để tạm dừng/kích hoạt/ngừng; các trường khác để sửa kế hoạch */
export const PATCH = handle<IdCtx>(async (req, ctx) => {
  const user = await requireUser("plan:manage");
  const raw = await req.json().catch(() => {
    throw new AppError(400, "Dữ liệu không hợp lệ.");
  });
  const id = idParam(ctx);
  if (raw && typeof raw === "object" && "status" in raw && Object.keys(raw).length === 1) {
    return ok(await setPlanStatus(id, planStatusSchema.parse(raw).status, user, clientIp(req)));
  }
  return ok(await updatePlan(id, planUpdateSchema.parse(raw), user, clientIp(req)));
});
