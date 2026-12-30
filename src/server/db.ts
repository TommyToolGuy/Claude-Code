import "server-only";
import { cache } from "react";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/generated/prisma/client";

/**
 * Database access.
 *
 * - On a normal server / your computer: one shared connection pool.
 * - On Cloudflare Workers: a fresh client for each request (Workers can't reuse
 *   a connection across requests), connected through Cloudflare Hyperdrive.
 *
 * "server-only" makes the build fail if this is ever imported into browser
 * code, so database credentials can never reach visitors.
 */
const onCloudflare = process.env.DEPLOY_TARGET === "cloudflare";

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

function nodeClient() {
  if (!globalForPrisma.prisma) {
    const connectionString = process.env.DATABASE_URL;
    if (!connectionString) throw new Error("DATABASE_URL is not set. Copy .env.example to .env and fill it in.");
    globalForPrisma.prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString }) });
  }
  return globalForPrisma.prisma;
}

const cloudflareClient = cache(async () => {
  const { getCloudflareContext } = await import("@opennextjs/cloudflare");
  const { env } = await getCloudflareContext({ async: true });
  const connectionString = (env as { HYPERDRIVE?: { connectionString: string } }).HYPERDRIVE?.connectionString ?? process.env.DATABASE_URL;
  if (!connectionString) throw new Error("No database connection: add a HYPERDRIVE binding in wrangler.jsonc.");
  return new PrismaClient({ adapter: new PrismaPg({ connectionString, maxUses: 1 }) });
});

// While `next build` pre-renders pages (e.g. the plans on /for-dentists), there is
// no Hyperdrive: use DATABASE_URL directly when it is set (Cloudflare Workers
// Builds sets it as a build secret).
const buildingWithDatabaseUrl = process.env.NEXT_PHASE === "phase-production-build" && Boolean(process.env.DATABASE_URL);

export async function getDb(): Promise<PrismaClient> {
  return onCloudflare && !buildingWithDatabaseUrl ? cloudflareClient() : nodeClient();
}
