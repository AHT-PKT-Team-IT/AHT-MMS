import type { IncidentStatus } from "@prisma/client";
import { handle, ok, parseBody, clientIp } from "@/lib/api";
import { requireUser } from "@/lib/auth";
import { searchParams } from "@/lib/params";
import { incidentCreateSchema } from "@/validations";
import { createIncident, listIncidents } from "@/services/incident.service";

export const dynamic = "force-dynamic";

export const GET = handle(async (req) => {
  const user = await requireUser();
  const sp = searchParams(req);
  return ok(await listIncidents({ user, status: sp.status as IncidentStatus | undefined, priority: sp.priority }));
});

export const POST = handle(async (req) => {
  const user = await requireUser("incident:create");
  const body = await parseBody(req, incidentCreateSchema);
  return ok(await createIncident(body, user, clientIp(req)), 201);
});
