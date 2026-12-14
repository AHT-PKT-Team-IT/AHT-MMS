import { AppError } from "@/lib/api";

export type IdCtx = { params: { id: string } };

export function idParam(ctx: IdCtx): number {
  const id = Number(ctx.params.id);
  if (!Number.isInteger(id) || id <= 0) throw new AppError(400, "ID không hợp lệ.");
  return id;
}

export function searchParams(req: Request): Record<string, string> {
  return Object.fromEntries(new URL(req.url).searchParams.entries());
}
