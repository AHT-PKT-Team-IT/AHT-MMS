import { handle, ok, parseBody, clientIp } from "@/lib/api";
import { requireUser } from "@/lib/auth";
import { idParam, type IdCtx } from "@/lib/params";
import { passwordResetSchema } from "@/validations";
import { resetUserPassword } from "@/services/admin.service";

export const dynamic = "force-dynamic";

export const POST = handle<IdCtx>(async (req, ctx) => {
  const user = await requireUser("admin:users");
  const { password } = await parseBody(req, passwordResetSchema);
  await resetUserPassword(idParam(ctx), password, user, clientIp(req));
  return ok({ success: true });
});
