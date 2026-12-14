import { z } from "zod";
import { handle, ok } from "@/lib/api";
import { requireUser } from "@/lib/auth";
import { searchParams } from "@/lib/params";
import { parseDateOnly } from "@/lib/dates";
import { buildReport, toExcel } from "@/services/report.service";

export const dynamic = "force-dynamic";

const q = z.object({
  kind: z.enum(["equipment", "maintenance", "incidents", "workload"]),
  format: z.enum(["json", "xlsx"]).default("json"),
  from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
});

export const GET = handle(async (req) => {
  const p = q.parse(searchParams(req));
  await requireUser(p.format === "xlsx" ? "report:export" : "report:view");
  const sheet = await buildReport(p.kind, {
    from: p.from ? parseDateOnly(p.from) : undefined,
    to: p.to ? new Date(parseDateOnly(p.to).getTime() + 86_399_999) : undefined,
  });
  if (p.format === "json") return ok(sheet);
  const buf = await toExcel(sheet);
  return new Response(new Uint8Array(buf), {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="mms-${p.kind}-${new Date().toISOString().slice(0, 10)}.xlsx"`,
      "Cache-Control": "no-store",
    },
  });
});
