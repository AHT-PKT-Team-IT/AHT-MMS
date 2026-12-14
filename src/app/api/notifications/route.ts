import { z } from "zod";
import { handle, ok, parseBody } from "@/lib/api";
import { requireUser } from "@/lib/auth";
import { listMyNotifications, markRead } from "@/services/notification.service";

export const dynamic = "force-dynamic";

export const GET = handle(async () => {
  const user = await requireUser();
  return ok(await listMyNotifications(user.id));
});

const markSchema = z.object({ ids: z.union([z.array(z.number().int()).max(200), z.literal("all")]) });

export const PATCH = handle(async (req) => {
  const user = await requireUser();
  const { ids } = await parseBody(req, markSchema);
  const res = await markRead(user.id, ids);
  return ok({ updated: res.count });
});
