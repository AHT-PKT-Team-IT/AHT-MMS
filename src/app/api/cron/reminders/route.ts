import { NextResponse } from "next/server";
import { timingSafeEqual } from "crypto";
import { runReminders } from "@/services/reminder.service";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

function authorized(req: Request): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  const header = req.headers.get("authorization") ?? "";
  const expected = Buffer.from(`Bearer ${secret}`);
  const got = Buffer.from(header);
  return got.length === expected.length && timingSafeEqual(got, expected);
}

/** Vercel Cron gọi GET kèm "Authorization: Bearer <CRON_SECRET>" (mục 9) */
export async function GET(req: Request) {
  if (!authorized(req)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  try {
    const summary = await runReminders();
    return NextResponse.json({ ok: true, summary });
  } catch {
    return NextResponse.json({ ok: false, error: "Reminder job failed; xem Vercel Runtime Logs." }, { status: 500 });
  }
}
