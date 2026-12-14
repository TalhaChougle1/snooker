import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { Role, MembershipTier } from "@prisma/client";
import prisma from "@/lib/db";
import { withAuth } from "@/lib/auth";
import { writeAuditLog } from "@/lib/audit";

export const GET = withAuth(async () => {
  const configs = await prisma.membershipConfig.findMany({ orderBy: { tier: "asc" } });
  return NextResponse.json(configs);
}, [Role.STAFF, Role.SUPER_ADMIN, Role.CUSTOMER]);

const updateSchema = z.object({
  tier: z.nativeEnum(MembershipTier),
  monthlyFeePaise: z.number().int().nonnegative(),
  tableDiscountPct: z.number().int().min(0).max(100),
  bookingWindowDays: z.number().int().positive(),
  priorityPeak: z.boolean(),
  freePlayMinutes: z.number().int().nonnegative(),
  guestPasses: z.number().int().nonnegative(),
  advancePct: z.number().int().min(0).max(100),
  freeLateCancel: z.number().int().nonnegative(),
  loyaltyMultiplierX10: z.number().int().nonnegative(),
});

export const PUT = withAuth(async (request, auth) => {
  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid body" }, { status: 400 }); }

  const parsed = updateSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });

  const existing = await prisma.membershipConfig.findUnique({ where: { tier: parsed.data.tier } });

  const config = await prisma.membershipConfig.upsert({
    where: { tier: parsed.data.tier },
    update: { ...parsed.data, updatedBy: auth.user.id },
    create: { ...parsed.data, updatedBy: auth.user.id },
  });

  await writeAuditLog({
    actorId: auth.user.id,
    action: "RATE_CHANGED",
    before: existing ? { ...existing } : undefined,
    after: { ...parsed.data },
  });

  return NextResponse.json(config);
}, [Role.SUPER_ADMIN]);
