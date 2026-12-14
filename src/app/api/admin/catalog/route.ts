import { z } from "zod";
import { handle, ok, parseBody } from "@/lib/api";
import { requireUser } from "@/lib/auth";
import { catalogSchema } from "@/validations";
import { createCategory, createLocation } from "@/services/admin.service";

export const dynamic = "force-dynamic";

const body = catalogSchema.extend({ kind: z.enum(["category", "location"]) });

export const POST = handle(async (req) => {
  const user = await requireUser("catalog:manage");
  const b = await parseBody(req, body);
  const created = b.kind === "category" ? await createCategory(b.name, user) : await createLocation(b.name, b.description, user);
  return ok(created, 201);
});
