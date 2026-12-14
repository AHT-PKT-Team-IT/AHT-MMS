import { z } from "zod";
import { handle, ok, parseBody, clientIp } from "@/lib/api";
import { requireUser } from "@/lib/auth";
import { idParam, type IdCtx } from "@/lib/params";
import { userUpdateSchema } from "@/validations";
import { setUserActive, updateUser } from "@/services/admin.service";

export const dynamic = "force-dynamic";

export const PATCH = handle<IdCtx>(async (req, ctx) => {
  const user = await requireUser("admin:users");
  const { isActive } = await parseBody(req, z.object({ isActive: z.boolean() }));
  return ok(await setUserActive(idParam(ctx), isActive, user, clientIp(req)));
});

export const PUT = handle<IdCtx>(async (req, ctx) => {
  const user = await requireUser("admin:users");
  const body = await parseBody(req, userUpdateSchema);
  return ok(await updateUser(idParam(ctx), body, user, clientIp(req)));
});
