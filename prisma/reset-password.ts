/**
 * Đặt lại mật khẩu cho 1 tài khoản (dùng khi quên mật khẩu admin).
 * Chạy: npm run db:reset-password -- <username>
 * Mật khẩu lấy từ RESET_PASSWORD, nếu không có thì dùng SEED_ADMIN_PASSWORD trong .env.
 */
import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import { passwordResetSchema } from "../src/validations";

const prisma = new PrismaClient();

async function main() {
  const username = process.argv[2] || process.env.SEED_ADMIN_USERNAME || "admin";
  const password = process.env.RESET_PASSWORD || process.env.SEED_ADMIN_PASSWORD || "";
  const check = passwordResetSchema.safeParse({ password, confirmPassword: password });
  if (!check.success) throw new Error("Mật khẩu không đạt: " + check.error.issues.map((i) => i.message).join(", "));

  const user = await prisma.user.update({
    where: { username },
    data: { passwordHash: await bcrypt.hash(password, 12), isActive: true },
    select: { id: true },
  });
  await prisma.auditLog.create({ data: { userId: null, action: "RESET_PASSWORD", entityName: "User", entityId: String(user.id) } });
  console.log(`Đã đặt lại mật khẩu cho "${username}".`);
}

main()
  .catch((e) => { console.error(e.message ?? e); process.exit(1); })
  .finally(() => prisma.$disconnect());
