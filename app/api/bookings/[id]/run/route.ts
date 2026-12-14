import { NextRequest, NextResponse } from "next/server";
import { Role } from "@prisma/client";
import prisma from "@/lib/db";
import { withAuth } from "@/lib/auth";
import { writeAuditLog } from "@/lib/audit";
import { broadcastTableUpdate } from "@/lib/sse";

export const POST = withAuth(async (request, auth, params) => {
  const id = params?.id;
  if (!id) return NextResponse.json({ error: "Missing booking id" }, { status: 400 });

  const booking = await prisma.booking.findUnique({ where: { id } });
  if (!booking) return NextResponse.json({ error: "Booking not found" }, { status: 404 });
  if (booking.status !== "CONFIRMED") return NextResponse.json({ error: "Booking is not confirmed" }, { status: 409 });

  // Snapshot rate config
  const rateConfig = await prisma.rateConfig.findFirst({ where: { isActive: true } });
  if (!rateConfig) return NextResponse.json({ error: "No active rate configuration" }, { status: 500 });

  const snap = await prisma.rateSnapshot.create({
    data: {
      rateConfigId: rateConfig.id,
      frameRateSingles: rateConfig.frameRateSingles, frameRateDoubles: rateConfig.frameRateDoubles,
      happyFrameSingles: rateConfig.happyFrameSingles, happyFrameDoubles: rateConfig.happyFrameDoubles,
      minuteRateSingles: rateConfig.minuteRateSingles, minuteRateDoubles: rateConfig.minuteRateDoubles,
      happyMinuteSingles: rateConfig.happyMinuteSingles, happyMinuteDoubles: rateConfig.happyMinuteDoubles,
      hourRateSingles: rateConfig.hourRateSingles, hourRateDoubles: rateConfig.hourRateDoubles,
      happyHourSingles: rateConfig.happyHourSingles, happyHourDoubles: rateConfig.happyHourDoubles,
      frameDurationMinutes: rateConfig.frameDurationMinutes,
      happyStartHour: rateConfig.happyStartHour, happyStartMinute: rateConfig.happyStartMinute,
      happyEndHour: rateConfig.happyEndHour, happyEndMinute: rateConfig.happyEndMinute,
    },
  });

  const now = new Date();
  const slotDurationMins = Math.round((booking.slotEnd.getTime() - booking.slotStart.getTime()) / 60_000);

  const session = await prisma.$transaction(async (tx) => {
    const sess = await tx.tableSession.create({
      data: {
        tableId: booking.tableId,
        staffId: auth.user.id,
        customerId: booking.customerId,
        billingMode: booking.billingMode,
        gameType: booking.gameType,
        rateSnapshotId: snap.id,
        bookedMinutes: slotDurationMins,
        startedAt: now,
        bookingId: id,
      },
    });
    await tx.booking.update({ where: { id }, data: { status: "RUNNING" } });
    await tx.table.update({ where: { id: booking.tableId }, data: { status: "RUNNING" } });
    return sess;
  });

  broadcastTableUpdate({ tableId: booking.tableId, status: "RUNNING", sessionId: session.id }, booking.tableId);
  await writeAuditLog({ actorId: auth.user.id, action: "SESSION_START", sessionId: session.id, after: { fromBooking: id } });

  return NextResponse.json({ session }, { status: 201 });
}, [Role.STAFF, Role.SUPER_ADMIN]);
