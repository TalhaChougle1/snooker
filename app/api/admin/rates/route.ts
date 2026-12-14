import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { Role } from "@prisma/client";
import prisma from "@/lib/db";
import { withAuth } from "@/lib/auth";
import { writeAuditLog } from "@/lib/audit";

const rateSchema = z.object({
  frameRateSingles: z.number().int().positive(),
  frameRateDoubles: z.number().int().positive(),
  happyFrameSingles: z.number().int().positive(),
  happyFrameDoubles: z.number().int().positive(),
  minuteRateSingles: z.number().int().positive(),
  minuteRateDoubles: z.number().int().positive(),
  happyMinuteSingles: z.number().int().positive(),
  happyMinuteDoubles: z.number().int().positive(),
  hourRateSingles: z.number().int().positive(),
  hourRateDoubles: z.number().int().positive(),
  happyHourSingles: z.number().int().positive(),
  happyHourDoubles: z.number().int().positive(),
  frameDurationMinutes: z.number().int().positive().default(35),
  happyStartHour: z.number().int().min(0).max(23).default(10),
  happyStartMinute: z.number().int().min(0).max(59).default(0),
  happyEndHour: z.number().int().min(0).max(23).default(16),
  happyEndMinute: z.number().int().min(0).max(59).default(0),
  gracePeriodMinutes: z.number().int().positive().default(2),
  creditLimitPaise: z.number().int().positive().default(200000),
  defaultAdvancePct: z.number().int().min(0).max(100).default(50),
});

export const GET = withAuth(async () => {
  const config = await prisma.rateConfig.findFirst({ where: { isActive: true } });
  return NextResponse.json(config);
}, [Role.STAFF, Role.SUPER_ADMIN]);

export const PUT = withAuth(async (request, auth) => {
  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid body" }, { status: 400 }); }

  const parsed = rateSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });

  const existing = await prisma.rateConfig.findFirst({ where: { isActive: true } });

  // Create new config and deactivate old one
  const newConfig = await prisma.$transaction([
    ...(existing ? [prisma.rateConfig.update({ where: { id: existing.id }, data: { isActive: false } })] : []),
    prisma.rateConfig.create({ data: { ...parsed.data, isActive: true, createdBy: auth.user.id } }),
  ]);

  await writeAuditLog({
    actorId: auth.user.id,
    action: "RATE_CHANGED",
    before: existing ? { ...existing } : undefined,
    after: { ...parsed.data },
  });

  return NextResponse.json(newConfig[newConfig.length - 1]);
}, [Role.SUPER_ADMIN]);
