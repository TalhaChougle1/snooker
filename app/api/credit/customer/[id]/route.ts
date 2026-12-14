import { NextRequest, NextResponse } from "next/server";
import { Role } from "@prisma/client";
import prisma from "@/lib/db";
import { withAuth } from "@/lib/auth";
import { getCustomerBalance } from "@/lib/credit";

export const GET = withAuth(async (request, auth, params) => {
  const customerId = params?.id;
  if (!customerId) return NextResponse.json({ error: "Missing id" }, { status: 400 });

  const rateConfig = await prisma.rateConfig.findFirst({ where: { isActive: true } });
  const limitPaise = rateConfig?.creditLimitPaise ?? 200_000;

  const entries = await prisma.creditEntry.findMany({
    where: { customerId },
    orderBy: { createdAt: "asc" },
  });

  const outstandingPaise = entries.reduce((sum, e) => sum + e.amountPaise, 0);
  const remainingPaise = Math.max(0, limitPaise - outstandingPaise);

  // For STAFF: omit staffId from entries. For ADMIN: include it with staff name.
  const isAdmin = auth.user.role === Role.SUPER_ADMIN;

  const safeEntries = isAdmin
    ? await Promise.all(entries.map(async (e) => {
        const staff = await prisma.user.findUnique({ where: { id: e.staffId }, select: { name: true } });
        return { ...e, staffName: staff?.name ?? "Unknown" };
      }))
    : entries.map(({ staffId, ...rest }) => rest);

  return NextResponse.json({ outstandingPaise, limitPaise, remainingPaise, entries: safeEntries });
}, [Role.STAFF, Role.SUPER_ADMIN]);
