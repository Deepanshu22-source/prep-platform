import { PrismaClient } from "@prisma/client";

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

function buildPooledDatabaseUrl(): string | undefined {
  const raw = process.env.DATABASE_URL;
  if (!raw) return undefined;
  try {
    const url = new URL(raw);
    // Critical for Supabase Transaction Pooler (port 6543 / Nano 15-slot pool):
    // Keep per-Lambda / per-worker connection_limit small (2 on Vercel, 3 locally)
    // so parallel static build workers or concurrent Lambdas NEVER exhaust Supavisor!
    const safeLimit = process.env.VERCEL ? "2" : "3";
    url.searchParams.set("connection_limit", safeLimit);
    if (!url.searchParams.has("pool_timeout")) {
      url.searchParams.set("pool_timeout", "12");
    }
    if (!url.searchParams.has("connect_timeout")) {
      url.searchParams.set("connect_timeout", "10");
    }
    return url.toString();
  } catch {
    return raw;
  }
}

const pooledUrl = buildPooledDatabaseUrl();

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient(
    pooledUrl ? { datasources: { db: { url: pooledUrl } } } : undefined
  );

// Reuse single PrismaClient across warm invocations in both dev and production
globalForPrisma.prisma = prisma;
