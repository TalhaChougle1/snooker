import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { Role, BillingMode, GameType } from "@prisma/client";
import prisma from "@/lib/db";
import { withAuth } from "@/lib/auth";
import { writeAuditLog } from "@/lib/audit";
import { broadcastTableUpdate } from "@/lib/sse";
import { assertBranchAccess } from "@/lib/branches";

const schema = z.object({
  tableId: z.string(),
  billingMode: z.nativeEnum(BillingMode),
  gameType: z.nativeEnum(GameType),
  customerId: z.string().optional(),
  bookedMinutes: z.number().int().positive().optional(),
  frameCount: z.number().int().positive().default(1),
  bookingId: z.string().optional(),
  players: z.array(z.object({
    customerId: z.string().optional(),
    displayName: z.string().min(1),
    phone: z.string().optional(),
  })).max(8).default([]),
});

export const POST = withAuth(async (request, auth) => {
  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid body" }, { status: 400 }); }

  const parsed = schema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });

  const { tableId, billingMode, gameType, customerId, bookedMinutes, frameCount, bookingId, players } = parsed.data;

  // Check table is free or reserved
  const table = await prisma.table.findUnique({ where: { id: tableId } });
  if (!table) return NextResponse.json({ error: "Table not found" }, { status: 404 });
  if (!(await assertBranchAccess(request, auth, table.branchId))) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  if (table.status === "MAINTENANCE") return NextResponse.json({ error: "Table is under maintenance" }, { status: 409 });
  if (table.status === "RUNNING" || table.status === "PAUSED") return NextResponse.json({ error: "Table already has an active session" }, { status: 409 });

  // Validate booked minutes for time-based modes
  if ((billingMode === "PER_MINUTE" || billingMode === "PER_HOUR") && !bookedMinutes) {
    return NextResponse.json({ error: "bookedMinutes required for PER_MINUTE and PER_HOUR modes" }, { status: 400 });
  }

  // Snapshot the active rate config
  const rateConfig = await prisma.rateConfig.findFirst({
    where: { isActive: true, tableType: table.type, branchId: table.branchId ?? undefined },
  });
  if (!rateConfig) return NextResponse.json({ error: "No active rate configuration" }, { status: 500 });

  const snapshot = await prisma.rateSnapshot.create({
    data: {
      rateConfigId: rateConfig.id,
      frameRateSingles: rateConfig.frameRateSingles,
      frameRateDoubles: rateConfig.frameRateDoubles,
      happyFrameSingles: rateConfig.happyFrameSingles,
      happyFrameDoubles: rateConfig.happyFrameDoubles,
      minuteRateSingles: rateConfig.minuteRateSingles,
      minuteRateDoubles: rateConfig.minuteRateDoubles,
      happyMinuteSingles: rateConfig.happyMinuteSingles,
      happyMinuteDoubles: rateConfig.happyMinuteDoubles,
      hourRateSingles: rateConfig.hourRateSingles,
      hourRateDoubles: rateConfig.hourRateDoubles,
      happyHourSingles: rateConfig.happyHourSingles,
      happyHourDoubles: rateConfig.happyHourDoubles,
      frameDurationMinutes: rateConfig.frameDurationMinutes,
      happyStartHour: rateConfig.happyStartHour,
      happyStartMinute: rateConfig.happyStartMinute,
      happyEndHour: rateConfig.happyEndHour,
      happyEndMinute: rateConfig.happyEndMinute,
    },
  });

  const now = new Date();
  const session = await prisma.tableSession.create({
    data: {
      branchId: table.branchId,
      tableId,
      staffId: auth.user.id,
      customerId: customerId ?? null,
      billingMode,
      gameType,
      rateSnapshotId: snapshot.id,
      bookedMinutes: bookedMinutes ?? null,
      frameCount,
      startedAt: now,
      bookingId: bookingId ?? null,
      players: {
        create: await Promise.all(players.map(async (player) => {
          const membership = player.customerId
            ? await prisma.membership.findUnique({ where: { userId: player.customerId } })
            : null;
          return {
            customerId: player.customerId ?? null,
            displayName: player.displayName,
            phone: player.phone ?? null,
            membershipSnapshot: membership ? JSON.stringify({ tier: membership.tier, endDate: membership.endDate }) : "{}",
          };
        })),
      },
    },
  });

  await prisma.table.update({ where: { id: tableId }, data: { status: "RUNNING" } });
  broadcastTableUpdate({ tableId, status: "RUNNING", sessionId: session.id }, tableId);

  await writeAuditLog({
    actorId: auth.user.id,
    action: "SESSION_START",
    sessionId: session.id,
    after: { tableId, billingMode, gameType, customerId },
  });

  return NextResponse.json(session, { status: 201 });
}, [Role.STAFF, Role.SUPER_ADMIN]);
