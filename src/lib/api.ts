import { NextResponse } from "next/server";
import { ZodError, type ZodTypeAny, type z } from "zod";
import { Prisma } from "@prisma/client";
import { AuthError } from "@/lib/rbac";
import { logger } from "@/lib/logger";

/** Lỗi nghiệp vụ có HTTP status rõ ràng */
export class AppError extends Error {
  constructor(public status: number, message: string, public details?: unknown) {
    super(message);
  }
}

export function ok<T>(data: T, status = 200) {
  return NextResponse.json({ data }, { status });
}

/** Kiểm tra Origin cho các mutation (chống CSRF, bổ sung cho SameSite cookie) */
export function assertSameOrigin(req: Request) {
  if (["GET", "HEAD", "OPTIONS"].includes(req.method)) return;
  const origin = req.headers.get("origin");
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
  if (!origin || !host) throw new AppError(403, "Yêu cầu không hợp lệ (thiếu Origin).");
  if (new URL(origin).host !== host) throw new AppError(403, "Yêu cầu không hợp lệ (sai Origin).");
}

export async function parseBody<S extends ZodTypeAny>(req: Request, schema: S): Promise<z.output<S>> {
  let json: unknown;
  try {
    json = await req.json();
  } catch {
    throw new AppError(400, "Dữ liệu gửi lên không phải JSON hợp lệ.");
  }
  return schema.parse(json);
}

/** Bọc route handler: chuẩn hoá lỗi -> JSON + HTTP status */
export function handle<Ctx = unknown>(fn: (req: Request, ctx: Ctx) => Promise<Response>) {
  return async (req: Request, ctx: Ctx): Promise<Response> => {
    try {
      assertSameOrigin(req);
      return await fn(req, ctx);
    } catch (err) {
      if (err instanceof AuthError) {
        return NextResponse.json({ error: err.message }, { status: err.status });
      }
      if (err instanceof AppError) {
        return NextResponse.json({ error: err.message, details: err.details }, { status: err.status });
      }
      if (err instanceof ZodError) {
        return NextResponse.json(
          { error: "Dữ liệu không hợp lệ, vui lòng kiểm tra các trường được đánh dấu.", fields: err.flatten().fieldErrors },
          { status: 422 },
        );
      }
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
        const target = (err.meta?.target as string[] | undefined)?.join(", ");
        return NextResponse.json({ error: `Giá trị đã tồn tại (${target ?? "trường duy nhất"}).` }, { status: 409 });
      }
      logger.error("Unhandled API error", { err: String(err) });
      return NextResponse.json({ error: "Lỗi hệ thống. Vui lòng thử lại hoặc liên hệ quản trị viên." }, { status: 500 });
    }
  };
}

export function clientIp(req: Request): string | undefined {
  return req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || undefined;
}
