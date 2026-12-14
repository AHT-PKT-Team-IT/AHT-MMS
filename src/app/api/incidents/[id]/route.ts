import { AppError, handle, ok, parseBody, clientIp } from "@/lib/api";
import { requireUser } from "@/lib/auth";
import { idParam, type IdCtx } from "@/lib/params";
import { incidentUpdateSchema } from "@/validations";
import { getIncident, updateIncident } from "@/services/incident.service";

export const dynamic = "force-dynamic";

export const GET = handle<IdCtx>(async (_req, ctx) => {
  const user = await requireUser();
  const inc = await getIncident(idParam(ctx), user);
  if (!inc) throw new AppError(404, "Không tìm thấy sự cố.");
  return ok(inc);
});

export const PATCH = handle<IdCtx>(async (req, ctx) => {
  const user = await requireUser("incident:manage");
  const body = await parseBody(req, incidentUpdateSchema);
  return ok(await updateIncident(idParam(ctx), body, user, clientIp(req)));
});
