import { handle, ok, parseBody } from "@/lib/api";
import { requireUser } from "@/lib/auth";
import { idParam, type IdCtx } from "@/lib/params";
import { workLogSchema } from "@/validations";
import { addWorkLog } from "@/services/workorder.service";

export const dynamic = "force-dynamic";

export const POST = handle<IdCtx>(async (req, ctx) => {
  const user = await requireUser("workorder:execute");
  const body = await parseBody(req, workLogSchema);
  return ok(await addWorkLog(idParam(ctx), body, user), 201);
});
