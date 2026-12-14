import { handle, ok, parseBody, clientIp } from "@/lib/api";
import { requireUser } from "@/lib/auth";
import { userCreateSchema } from "@/validations";
import { createUser, listUsers } from "@/services/admin.service";

export const dynamic = "force-dynamic";

export const GET = handle(async () => {
  await requireUser("admin:users");
  return ok(await listUsers());
});

export const POST = handle(async (req) => {
  const user = await requireUser("admin:users");
  const body = await parseBody(req, userCreateSchema);
  return ok(await createUser(body, user, clientIp(req)), 201);
});
