import { PrismaClient } from "@prisma/client";
import { PrismaBetterSqlite3 } from "@prisma/adapter-better-sqlite3";

declare global {
  // eslint-disable-next-line no-var
  var __prisma: PrismaClient | undefined;
}

function createClient() {
  const url = process.env.DATABASE_URL ?? "file:./prisma/dev.db";
  const adapter = new PrismaBetterSqlite3({ url });

  const client = new PrismaClient({
    adapter,
    ...(process.env.NODE_ENV === "development" && {
      log: [
        { emit: "event", level: "query" },
        { emit: "stdout", level: "warn" },
        { emit: "stdout", level: "error" },
      ],
    }),
  });

  // Log slow queries in development so we can find N+1s
  if (process.env.NODE_ENV === "development") {
    // @ts-expect-error – event typing varies between Prisma versions
    client.$on("query", (e: { query: string; duration: number }) => {
      if (e.duration > 100) {
        console.warn(`[slow-query ${e.duration}ms] ${e.query.slice(0, 120)}`);
      }
    });
  }

  return client;
}

export const prisma = globalThis.__prisma ?? createClient();
if (process.env.NODE_ENV !== "production") globalThis.__prisma = prisma;

export default prisma;
