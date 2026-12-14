import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";

type Tx = Prisma.TransactionClient;

export async function writeAudit(
  input: {
    userId: number | null;
    action: string;
    entityName: string;
    entityId: number | string;
    before?: unknown;
    after?: unknown;
    ipAddress?: string;
  },
  tx: Tx = prisma,
) {
  await tx.auditLog.create({
    data: {
      userId: input.userId,
      action: input.action,
      entityName: input.entityName,
      entityId: String(input.entityId),
      before: sanitize(input.before),
      after: sanitize(input.after),
      ipAddress: input.ipAddress,
    },
  });
}

// Loại bỏ trường nhạy cảm và chuẩn hoá về JSON
function sanitize(v: unknown): Prisma.InputJsonValue | undefined {
  if (v === undefined || v === null) return undefined;
  const json = JSON.parse(JSON.stringify(v, (k, val) => (k === "passwordHash" ? undefined : val)));
  return json as Prisma.InputJsonValue;
}

export async function listAuditLogs(page = 1, pageSize = 50) {
  const [items, total] = await Promise.all([
    prisma.auditLog.findMany({
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
      include: { user: { select: { username: true, fullName: true } } },
    }),
    prisma.auditLog.count(),
  ]);
  return { items, total, page, pageSize };
}
