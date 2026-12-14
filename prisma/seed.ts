/**
 * Seed dữ liệu khởi tạo: Roles, tài khoản Administrator, danh mục, vị trí, cấu hình cảnh báo.
 * Chạy: SEED_ADMIN_PASSWORD='...' npx prisma db seed
 * Không tạo tài khoản quản trị với mật khẩu yếu (mục 10).
 */
import { PrismaClient, RoleName } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

async function main() {
  for (const name of Object.values(RoleName)) {
    await prisma.role.upsert({ where: { name }, update: {}, create: { name } });
  }

  const username = process.env.SEED_ADMIN_USERNAME || "admin";
  const password = process.env.SEED_ADMIN_PASSWORD || "";
  if (password.length < 12) {
    throw new Error("SEED_ADMIN_PASSWORD phải có tối thiểu 12 ký tự.");
  }
  const adminRole = await prisma.role.findUniqueOrThrow({ where: { name: "Administrator" } });
  await prisma.user.upsert({
    where: { username },
    update: {},
    create: {
      username,
      fullName: "System Administrator",
      passwordHash: await bcrypt.hash(password, 12),
      roleId: adminRole.id,
    },
  });

  const categories = ["Máy tính", "Máy in", "Thiết bị mạng", "Màn hình thông tin", "Raspberry Pi", "Khác"];
  for (const name of categories) {
    await prisma.category.upsert({ where: { name }, update: {}, create: { name } });
  }

  const locations = ["Văn phòng chính", "Phòng máy chủ", "Kho"];
  for (const name of locations) {
    await prisma.location.upsert({ where: { name }, update: {}, create: { name } });
  }

  await prisma.systemSetting.upsert({
    where: { key: "reminder.thresholds" },
    update: {},
    create: { key: "reminder.thresholds", value: { upcoming: 7, approaching: 3 } },
  });

  console.log(`Seed hoàn tất. Admin: ${username}`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
