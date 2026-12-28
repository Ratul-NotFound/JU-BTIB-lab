import { PrismaClient } from "@prisma/client";

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

function formatDatabaseUrl(rawUrl?: string): string | undefined {
  if (!rawUrl) return undefined;
  const trimmed = rawUrl.trim();

  try {
    const parsed = new URL(trimmed);
    const isPooler =
      parsed.port === "6543" || parsed.hostname.includes("pooler.supabase.com");

    if (isPooler) {
      if (!parsed.searchParams.has("pgbouncer")) {
        parsed.searchParams.set("pgbouncer", "true");
      }
      // Balanced limit for parallel RSC Promise.all queries without starving PgBouncer
      if (!parsed.searchParams.has("connection_limit")) {
        parsed.searchParams.set("connection_limit", "5");
      }
      if (!parsed.searchParams.has("pool_timeout")) {
        parsed.searchParams.set("pool_timeout", "15");
      }
    } else if (!parsed.searchParams.has("connection_limit")) {
      parsed.searchParams.set("connection_limit", "5");
    }

    if (!parsed.searchParams.has("connect_timeout")) {
      parsed.searchParams.set("connect_timeout", "15");
    }

    return parsed.toString();
  } catch {
    return trimmed;
  }
}

const rawDbUrl = process.env.DATABASE_URL || process.env.DIRECT_URL;
const dbUrl = formatDatabaseUrl(rawDbUrl);

export const db =
  globalForPrisma.prisma ??
  new PrismaClient({
    datasources: dbUrl ? { db: { url: dbUrl } } : undefined,
    log:
      process.env.DEBUG_QUERIES === "true"
        ? ["query", "error", "warn"]
        : ["error", "warn"],
  });

// Always cache client on globalThis so serverless warm containers reuse the single connection pool
globalForPrisma.prisma = db;
