import { NextResponse } from "next/server";
import { Role } from "@prisma/client";
import prisma from "@/lib/db";
import { withAuth } from "@/lib/auth";

export const GET = withAuth(async (request) => {
  const { searchParams } = new URL(request.url);
  const customerId = searchParams.get("customerId") || undefined;
  const staffId = searchParams.get("staffId") || undefined;
  const type = searchParams.get("type") || undefined; // "credit" | "repayment"
  const fromStr = searchParams.get("from");
  const toStr = searchParams.get("to");
  const from = fromStr ? new Date(`${fromStr}T00:00:00+05:30`) : undefined;
  const to = toStr ? new Date(`${toStr}T23:59:59.999+05:30`) : undefined;

  const where: Record<string, unknown> = {};
  if (customerId) where.customerId = customerId;
  if (staffId) where.staffId = staffId;
  if (type === "credit") where.amountPaise = { gt: 0 };
  if (type === "repayment") where.amountPaise = { lt: 0 };
  if (from || to) {
    where.createdAt = {
      ...(from && !isNaN(from.getTime()) ? { gte: from } : {}),
      ...(to && !isNaN(to.getTime()) ? { lte: to } : {}),
    };
  }

  const [entries, allEntries, rateConfig, customers, staffList] = await Promise.all([
    prisma.creditEntry.findMany({
      where,
      orderBy: { createdAt: "desc" },
      include: {
        customer: { select: { id: true, name: true, phone: true } },
        staff: { select: { id: true, name: true } },
      },
    }),
    prisma.creditEntry.findMany({
      select: { customerId: true, amountPaise: true },
    }),
    prisma.rateConfig.findFirst({ where: { isActive: true }, select: { creditLimitPaise: true } }),
    prisma.user.findMany({
      where: { role: Role.CUSTOMER },
      select: { id: true, name: true },
      orderBy: { name: "asc" },
    }),
    prisma.user.findMany({
      where: { role: { in: [Role.STAFF, Role.SUPER_ADMIN] } },
      select: { id: true, name: true },
      orderBy: { name: "asc" },
    }),
  ]);

  const balances: Record<string, number> = {};
  for (const e of allEntries) {
    balances[e.customerId] = (balances[e.customerId] ?? 0) + e.amountPaise;
  }

  const limitPaise = rateConfig?.creditLimitPaise ?? 200_000;

  return NextResponse.json({ entries, balances, limitPaise, customers, staffList });
}, [Role.SUPER_ADMIN]);
