import type { NotificationType, Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";

type Tx = Prisma.TransactionClient;

/**
 * Tạo thông báo idempotent: dedupeKey UNIQUE + skipDuplicates.
 * Cùng một kế hoạch/kỳ/ngưỡng/người nhận chỉ tạo một notification (mục 4.5).
 */
export async function notifyUsers(
  tx: Tx,
  userIds: number[],
  n: {
    type: NotificationType;
    title: string;
    message?: string;
    referenceType?: string;
    referenceId?: number;
    dueDate?: Date;
    dedupeBase: string;
  },
): Promise<number> {
  const unique = Array.from(new Set(userIds));
  if (unique.length === 0) return 0;
  const res = await tx.notification.createMany({
    data: unique.map((userId) => ({
      userId,
      type: n.type,
      title: n.title,
      message: n.message,
      referenceType: n.referenceType,
      referenceId: n.referenceId,
      dueDate: n.dueDate,
      dedupeKey: `${n.dedupeBase}:user:${userId}`,
    })),
    skipDuplicates: true,
  });
  return res.count;
}

export async function listMyNotifications(userId: number, take = 30) {
  const [items, unread] = await Promise.all([
    prisma.notification.findMany({ where: { userId }, orderBy: { createdAt: "desc" }, take }),
    prisma.notification.count({ where: { userId, isRead: false } }),
  ]);
  return { items, unread };
}

export async function markRead(userId: number, ids: number[] | "all") {
  return prisma.notification.updateMany({
    where: { userId, isRead: false, ...(ids === "all" ? {} : { id: { in: ids } }) },
    data: { isRead: true, readAt: new Date() },
  });
}
