/**
 * lib/db.ts — Prisma client singleton
 *
 * Uses @prisma/adapter-pg (PostgreSQL) everywhere.
 * Schema provider is "postgresql" — works with Neon locally and on Vercel.
 *
 * Set DATABASE_URL to your Neon pooled connection string in:
 *   - .env.local  (local dev)
 *   - Vercel environment variables (production)
 *
 * Get your Neon URL from: https://console.neon.tech
 * → your project → Connection string → toggle "Pooled connection"
 */

import { PrismaClient } from "@prisma/client";
import { Pool } from "pg";
import { PrismaPg } from "@prisma/adapter-pg";

declare global {
  // eslint-disable-next-line no-var
  var __prisma: PrismaClient | undefined;
}

function createClient(): PrismaClient {
  const connectionString = process.env.DATABASE_URL;

  if (!connectionString) {
    throw new Error(
      "DATABASE_URL is not set. " +
      "Add it to .env.local (local dev) or Vercel environment variables (production). " +
      "Get your Neon URL from https://console.neon.tech"
    );
  }

  const pool = new Pool({
    connectionString,
    max: 2,                        // small pool — serverless functions are short-lived
    idleTimeoutMillis: 10_000,
    connectionTimeoutMillis: 8_000,
    ssl: connectionString.includes("neon.tech") || connectionString.includes("sslmode=require")
      ? { rejectUnauthorized: false }
      : false,
  });

  const adapter = new PrismaPg(pool);
  return new PrismaClient({ adapter });
}

export const prisma = globalThis.__prisma ?? createClient();

// Reuse across hot-reloads in development to avoid connection exhaustion
if (process.env.NODE_ENV !== "production") {
  globalThis.__prisma = prisma;
}

export default prisma;
