import { AppError, handle, ok, parseBody } from "@/lib/api";
import { requireUser } from "@/lib/auth";
import { thresholdsSchema } from "@/validations";
import { getThresholds, setThresholds } from "@/services/settings.service";

export const dynamic = "force-dynamic";

export const GET = handle(async () => {
  await requireUser("admin:settings");
  return ok(await getThresholds());
});

export const PUT = handle(async (req) => {
  const user = await requireUser("admin:settings");
  const value = await parseBody(req, thresholdsSchema);
  try {
    await setThresholds(value, user);
  } catch (e) {
    throw new AppError(422, (e as Error).message);
  }
  return ok(value);
});
