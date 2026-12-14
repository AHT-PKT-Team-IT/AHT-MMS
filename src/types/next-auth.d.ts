import type { RoleName } from "@prisma/client";

declare module "next-auth" {
  interface Session {
    user: {
      id: number;
      username: string;
      name: string;
      role: RoleName;
      technicianId: number | null;
    };
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    uid?: number;
    username?: string;
    role?: RoleName;
    technicianId?: number | null;
  }
}
