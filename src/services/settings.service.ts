import { prisma } from "@/lib/prisma";
import { thresholdsSchema } from "@/validations";
import type { SessionUser } from "@/lib/auth";
import { writeAudit } from "./audit.service";

const DEFAULT = { upcoming: 7, approaching: 3 };

export async function getThresholds() {
  const row = await prisma.systemSetting.findUnique({ where: { key: "reminder.thresholds" } });
  const parsed = thresholdsSchema.safeParse(row?.value);
  return parsed.success ? parsed.data : DEFAULT;
}

export async function setThresholds(value: { upcoming: number; approaching: number }, user: SessionUser) {
  if (value.approaching >= value.upcoming) throw new Error("Ngưỡng 'gần đến hạn' phải nhỏ hơn 'sắp đến hạn'.");
  const before = await getThresholds();
  await prisma.systemSetting.upsert({
    where: { key: "reminder.thresholds" },
    update: { value },
    create: { key: "reminder.thresholds", value },
  });
  await writeAudit({ userId: user.id, action: "UPDATE", entityName: "SystemSetting", entityId: "reminder.thresholds", before, after: value });
}
