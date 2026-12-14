import type { NextAuthOptions } from "next-auth";
import { getServerSession } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import bcrypt from "bcryptjs";
import type { RoleName } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { AuthError, can, type Permission } from "@/lib/rbac";
import { loginSchema } from "@/validations/auth";

export type SessionUser = {
  id: number;
  username: string;
  name: string;
  role: RoleName;
  technicianId: number | null;
};

// Hash giả để so sánh khi user không tồn tại -> thời gian phản hồi đồng đều (TC-01)
const DUMMY_HASH = "$2a$12$ZByJyDKaJsRfMXikqLUqfedP1.JyiTRDWl6hgb9RXWsSgHF4nFIOa";

export const authOptions: NextAuthOptions = {
  session: { strategy: "jwt", maxAge: 8 * 60 * 60 },
  pages: { signIn: "/login" },
  providers: [
    CredentialsProvider({
      name: "Tài khoản nội bộ",
      credentials: {
        username: { label: "Tên đăng nhập", type: "text" },
        password: { label: "Mật khẩu", type: "password" },
      },
      async authorize(raw) {
        const parsed = loginSchema.safeParse(raw);
        if (!parsed.success) return null;
        const { username, password } = parsed.data;

        const user = await prisma.user.findUnique({
          where: { username },
          include: { role: true, technician: true },
        });
        const ok = await bcrypt.compare(password, user?.passwordHash ?? DUMMY_HASH);
        if (!user || !ok || !user.isActive) return null;

        await prisma.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } });

        return {
          id: String(user.id),
          name: user.fullName,
          username: user.username,
          role: user.role.name,
          technicianId: user.technician?.id ?? null,
        } as never;
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        const u = user as unknown as { id: string; username: string; role: RoleName; technicianId: number | null };
        token.uid = Number(u.id);
        token.username = u.username;
        token.role = u.role;
        token.technicianId = u.technicianId;
      }
      return token;
    },
    async session({ session, token }) {
      session.user = {
        id: token.uid as number,
        username: token.username as string,
        name: (token.name as string) ?? "",
        role: token.role as RoleName,
        technicianId: (token.technicianId as number | null) ?? null,
      };
      return session;
    },
  },
};

/** Lấy user hiện tại; trả null nếu chưa đăng nhập */
export async function getCurrentUser(): Promise<SessionUser | null> {
  const session = await getServerSession(authOptions);
  return (session?.user as SessionUser | undefined) ?? null;
}

/** Bắt buộc đăng nhập và (tuỳ chọn) có quyền; ném AuthError nếu không đạt */
export async function requireUser(permission?: Permission): Promise<SessionUser> {
  const user = await getCurrentUser();
  if (!user) throw new AuthError(401, "Bạn cần đăng nhập để tiếp tục.");
  if (permission && !can(user.role, permission)) {
    throw new AuthError(403, "Bạn không có quyền thực hiện thao tác này.");
  }
  return user;
}
