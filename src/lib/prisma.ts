import { PrismaClient } from "@prisma/client";

// Singleton toàn cục (globalThis) để tái sử dụng kết nối trong môi trường Serverless (mục 5.2)
const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: process.env.NODE_ENV === "development" ? ["warn", "error"] : ["error"],
  });

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;
