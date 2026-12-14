import { NextResponse } from "next/server";
import { Role } from "@prisma/client";
import prisma from "@/lib/db";
import { withAuth } from "@/lib/auth";

function toISTDateKey(d: Date): string {
  return d.toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
}

function getISTHour(d: Date): number {
  const h = d.toLocaleString("en-GB", { hour: "2-digit", hour12: false, timeZone: "Asia/Kolkata" });
  return parseInt(h, 10) || 0;
}

export const GET = withAuth(async (request) => {
  const { searchParams } = new URL(request.url);
  const days = Math.min(90, Math.max(1, parseInt(searchParams.get("days") ?? "7", 10) || 7));

  const since = new Date();
  since.setDate(since.getDate() - days);
  since.setHours(0, 0, 0, 0);

  const [payments, tables, sessions] = await Promise.all([
    prisma.payment.findMany({
      where: { createdAt: { gte: since }, verifiedAt: { not: null } },
      include: { bill: { include: { session: { include: { table: true } } } } },
      orderBy: { createdAt: "asc" },
    }),
    prisma.table.findMany({ orderBy: { number: "asc" } }),
    prisma.tableSession.findMany({
      where: { startedAt: { gte: since }, isVoided: false },
      select: { tableId: true, startedAt: true },
    }),
  ]);

  // Group revenue and session count by IST date
  const byDate: Record<string, { totalPaise: number; sessionCount: number }> = {};
  for (let i = 0; i < days; i++) {
    const d = new Date();
    d.setDate(d.getDate() - (days - 1 - i));
    byDate[toISTDateKey(d)] = { totalPaise: 0, sessionCount: 0 };
  }

  for (const p of payments) {
    const date = toISTDateKey(p.createdAt);
    if (date in byDate) {
      byDate[date].totalPaise += p.amountPaise;
      byDate[date].sessionCount += 1;
    }
  }

  const daily = Object.entries(byDate).map(([date, v]) => ({
    date,
    totalPaise: v.totalPaise,
    sessionCount: v.sessionCount,
  }));

  const total = payments.reduce((s, p) => s + p.amountPaise, 0);

  // Build Table Utilisation Heatmap (hours 10..22 across each table)
  const hoursRange = Array.from({ length: 13 }, (_, idx) => 10 + idx); // 10..22
  const heatmap = tables.map((t) => {
    const counts = hoursRange.map((hr) => {
      return sessions.filter((s) => s.tableId === t.id && getISTHour(s.startedAt) === hr).length;
    });
    return {
      tableId: t.id,
      tableNumber: t.number,
      tableName: t.name,
      hours: hoursRange.map((hr, i) => ({ hour: hr, count: counts[i] })),
    };
  });

  return NextResponse.json({ daily, total, days, heatmap });
}, [Role.SUPER_ADMIN]);
