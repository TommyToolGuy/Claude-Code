import "server-only";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/generated/prisma/client";

/**
 * One shared database connection for the whole app.
 * "server-only" makes the build fail if this is ever imported into browser code,
 * so database credentials can never leak to visitors.
 */
function createClient() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) throw new Error("DATABASE_URL is not set. Copy .env.example to .env and fill it in.");
  return new PrismaClient({ adapter: new PrismaPg({ connectionString }) });
}

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

export const db = globalForPrisma.prisma ?? createClient();

// Reuse the connection across hot reloads in development.
if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = db;
