/**
 * lib/db.ts — Prisma client singleton
 *
 * Uses SQLite (better-sqlite3) locally and PostgreSQL (pg) on Vercel.
 * The adapter is selected based on DATABASE_URL prefix at runtime —
 * no code changes needed between environments.
 *
 * Local:      DATABASE_URL="file:./prisma/dev.db"
 * Production: DATABASE_URL="postgresql://..." (set in Vercel env vars)
 */

import { PrismaClient } from "@prisma/client";

declare global {
  // eslint-disable-next-line no-var
  var __prisma: PrismaClient | undefined;
}

function createClient(): PrismaClient {
  const url = process.env.DATABASE_URL ?? "file:./prisma/dev.db";
  const isSQLite = url.startsWith("file:");

  if (isSQLite) {
    // Local development — SQLite
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { PrismaBetterSqlite3 } = require("@prisma/adapter-better-sqlite3");
    const adapter = new PrismaBetterSqlite3({ url });
    return new PrismaClient({ adapter });
  }

  // Production — PostgreSQL (Neon / Vercel Postgres)
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { Pool } = require("pg");
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { PrismaPg } = require("@prisma/adapter-pg");
  const pool = new Pool({
    connectionString: url,
    max: 2,                        // small pool — serverless functions are short-lived
    idleTimeoutMillis: 10_000,
    connectionTimeoutMillis: 8_000,
    ssl: { rejectUnauthorized: false }, // required for Neon
  });
  const adapter = new PrismaPg(pool);
  return new PrismaClient({ adapter });
}

export const prisma = globalThis.__prisma ?? createClient();

// Reuse across hot-reloads in development
if (process.env.NODE_ENV !== "production") {
  globalThis.__prisma = prisma;
}

export default prisma;
