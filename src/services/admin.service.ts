import bcrypt from "bcryptjs";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { AppError } from "@/lib/api";
import type { SessionUser } from "@/lib/auth";
import type { userCreateSchema, userUpdateSchema } from "@/validations";
import { writeAudit } from "./audit.service";

// Không bao giờ trả passwordHash ra ngoài (mục 5.2)
const userSelect = {
  id: true, username: true, fullName: true, email: true, isActive: true, lastLoginAt: true, createdAt: true,
  role: { select: { name: true } },
  technician: { select: { id: true, employeeCode: true, department: true } },
} as const;

export async function listUsers() {
  return prisma.user.findMany({ select: userSelect, orderBy: { username: "asc" } });
}

export async function createUser(input: z.infer<typeof userCreateSchema>, actor: SessionUser, ip?: string) {
  const role = await prisma.role.findUniqueOrThrow({ where: { name: input.role } });
  if (input.role === "Technician" && !input.employeeCode) throw new AppError(422, "Kỹ thuật viên cần có mã nhân viên.");
  return prisma.$transaction(async (tx) => {
    const user = await tx.user.create({
      data: {
        username: input.username,
        fullName: input.fullName,
        email: input.email,
        roleId: role.id,
        passwordHash: await bcrypt.hash(input.password, 12),
        ...(input.role === "Technician"
          ? { technician: { create: { employeeCode: input.employeeCode!, department: input.department } } }
          : {}),
      },
      select: userSelect,
    });
    await writeAudit({ userId: actor.id, action: "CREATE", entityName: "User", entityId: user.id, after: user, ipAddress: ip }, tx);
    return user;
  });
}

export async function setUserActive(id: number, isActive: boolean, actor: SessionUser, ip?: string) {
  if (id === actor.id && !isActive) throw new AppError(409, "Không thể tự khoá tài khoản của chính mình.");
  const user = await prisma.user.update({ where: { id }, data: { isActive }, select: userSelect });
  await writeAudit({ userId: actor.id, action: isActive ? "ACTIVATE" : "DEACTIVATE", entityName: "User", entityId: id, ipAddress: ip });
  return user;
}

export async function updateUser(id: number, input: z.infer<typeof userUpdateSchema>, actor: SessionUser, ip?: string) {
  return prisma.$transaction(async (tx) => {
    const before = await tx.user.findUnique({ where: { id }, select: userSelect });
    if (!before) throw new AppError(404, "Không tìm thấy tài khoản.");
    const user = await tx.user.update({ where: { id }, data: { fullName: input.fullName, email: input.email }, select: userSelect });
    await writeAudit({ userId: actor.id, action: "UPDATE", entityName: "User", entityId: id, before, after: user, ipAddress: ip }, tx);
    return user;
  });
}

export async function resetUserPassword(id: number, password: string, actor: SessionUser, ip?: string) {
  const exists = await prisma.user.findUnique({ where: { id }, select: { id: true } });
  if (!exists) throw new AppError(404, "Không tìm thấy tài khoản.");
  await prisma.user.update({ where: { id }, data: { passwordHash: await bcrypt.hash(password, 12) } });
  // Không ghi mật khẩu/hash vào audit
  await writeAudit({ userId: actor.id, action: "RESET_PASSWORD", entityName: "User", entityId: id, ipAddress: ip });
}

export async function listTechnicians() {
  return prisma.technician.findMany({
    include: {
      user: { select: { fullName: true, isActive: true, email: true } },
      _count: { select: { workOrders: { where: { status: { in: ["Pending", "Assigned", "InProgress", "OnHold"] } } } } },
    },
    orderBy: { employeeCode: "asc" },
  });
}

export async function technicianOptions() {
  return prisma.technician.findMany({
    where: { user: { isActive: true } },
    select: { id: true, employeeCode: true, user: { select: { fullName: true } } },
    orderBy: { employeeCode: "asc" },
  });
}

export async function categoryOptions() {
  return prisma.category.findMany({ where: { isActive: true }, orderBy: { name: "asc" } });
}
export async function locationOptions() {
  return prisma.location.findMany({ where: { isActive: true }, orderBy: { name: "asc" } });
}

export async function createCategory(name: string, actor: SessionUser) {
  const c = await prisma.category.create({ data: { name } });
  await writeAudit({ userId: actor.id, action: "CREATE", entityName: "Category", entityId: c.id, after: c });
  return c;
}
export async function createLocation(name: string, description: string | null, actor: SessionUser) {
  const l = await prisma.location.create({ data: { name, description } });
  await writeAudit({ userId: actor.id, action: "CREATE", entityName: "Location", entityId: l.id, after: l });
  return l;
}
