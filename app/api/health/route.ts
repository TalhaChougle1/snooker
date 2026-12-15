import { NextResponse } from "next/server";
import prisma from "@/lib/db";

/**
 * Lightweight health / keep-warm endpoint.
 * Ping every 4 minutes with a free uptime monitor to prevent Neon compute
 * from suspending between requests.
 *
 * Example uptime monitor: https://uptimerobot.com (free tier, 5-min interval)
 * Target URL: https://your-app.vercel.app/api/health
 */
export async function GET() {
  const start = Date.now();
  try {
    // A single cheap query — just proves the DB is reachable
    await prisma.$queryRaw`SELECT 1`;
    return NextResponse.json({ ok: true, latencyMs: Date.now() - start }, {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: "Database unreachable", latencyMs: Date.now() - start },
      { status: 503, headers: { "Cache-Control": "no-store" } }
    );
  }
}
