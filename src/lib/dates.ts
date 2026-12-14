/**
 * Tiện ích ngày theo múi giờ ứng dụng (mặc định Asia/Ho_Chi_Minh).
 * Ngày nghiệp vụ (DATE) được biểu diễn là Date UTC 00:00 của ngày đó.
 */
import type { FrequencyType } from "@prisma/client";

export const APP_TZ = process.env.APP_TIMEZONE || "Asia/Ho_Chi_Minh";

/** Trả về "YYYY-MM-DD" của thời điểm `d` theo múi giờ ứng dụng */
export function toLocalDateString(d: Date = new Date(), tz: string = APP_TZ): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: tz,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(d);
}

/** "YYYY-MM-DD" -> Date UTC 00:00 */
export function parseDateOnly(s: string): Date {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

/** Date (cột DATE) -> "YYYY-MM-DD" */
export function dateOnlyString(d: Date): string {
  return d.toISOString().slice(0, 10);
}

/** Hôm nay theo múi giờ ứng dụng, dạng Date UTC 00:00 */
export function todayDateOnly(now: Date = new Date()): Date {
  return parseDateOnly(toLocalDateString(now));
}

/** Số ngày còn lại từ hôm nay (theo TZ) đến ngày đến hạn; âm nếu quá hạn */
export function daysUntil(due: Date, now: Date = new Date()): number {
  const today = todayDateOnly(now).getTime();
  return Math.round((parseDateOnly(dateOnlyString(due)).getTime() - today) / 86_400_000);
}

function addMonthsClamped(d: Date, months: number): Date {
  const y = d.getUTCFullYear();
  const m = d.getUTCMonth() + months;
  const day = d.getUTCDate();
  const lastDay = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
  return new Date(Date.UTC(y, m, Math.min(day, lastDay)));
}

/** Cộng một chu kỳ bảo trì vào ngày gốc */
export function addFrequency(base: Date, type: FrequencyType, value: number): Date {
  const d = parseDateOnly(dateOnlyString(base));
  switch (type) {
    case "Day":
    case "Custom":
      return new Date(d.getTime() + value * 86_400_000);
    case "Week":
      return new Date(d.getTime() + value * 7 * 86_400_000);
    case "Month":
      return addMonthsClamped(d, value);
    case "Quarter":
      return addMonthsClamped(d, value * 3);
    case "Year":
      return addMonthsClamped(d, value * 12);
  }
}

export function formatDate(d: Date | null | undefined): string {
  if (!d) return "—";
  const s = dateOnlyString(d);
  const [y, m, day] = s.split("-");
  return `${day}/${m}/${y}`;
}

export function formatDateTime(d: Date | null | undefined): string {
  if (!d) return "—";
  return new Intl.DateTimeFormat("vi-VN", {
    timeZone: APP_TZ,
    dateStyle: "short",
    timeStyle: "short",
  }).format(d);
}
