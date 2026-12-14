import { NextRequest, NextResponse } from "next/server";
import { Role, BillingMode } from "@prisma/client";
import prisma from "@/lib/db";
import { withAuth } from "@/lib/auth";
import { assertBranchAccess } from "@/lib/branches";
import { broadcastTableUpdate } from "@/lib/sse";
import { writeAuditLog } from "@/lib/audit";

export const POST = withAuth(async (request, auth, params) => {
  const id = params?.id;
  const requestRow = await prisma.publicStartRequest.findUnique({ where: { id }, include: { table: true } });
  if (!requestRow) return NextResponse.json({ error: "Request not found" }, { status: 404 });
  if (!(await assertBranchAccess(request, auth, requestRow.branchId))) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  if (requestRow.status !== "PENDING") return NextResponse.json({ error: "Request is not pending" }, { status: 409 });
  if (requestRow.expiresAt < new Date()) {
    await prisma.publicStartRequest.update({ where: { id }, data: { status: "EXPIRED" } });
    return NextResponse.json({ error: "Request expired" }, { status: 410 });
  }
  const table = requestRow.table;
  if (["RUNNING", "PAUSED", "TIME_OVER", "MAINTENANCE"].includes(table.status)) {
    return NextResponse.json({ error: "Table is not available" }, { status: 409 });
  }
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
  const session = await prisma.tableSession.create({
    data: {
      branchId: table.branchId,
      tableId: table.id,
      staffId: auth.user.id,
      billingMode: requestRow.billingMode,
      gameType: requestRow.gameType,
      rateSnapshotId: snapshot.id,
      bookedMinutes: requestRow.billingMode === BillingMode.PER_FRAME ? null : requestRow.bookedMinutes,
      frameCount: 1,
      startedAt: new Date(),
      players: requestRow.customerName ? { create: { displayName: requestRow.customerName, phone: requestRow.phone, membershipSnapshot: "{}" } } : undefined,
    },
  });
  await prisma.table.update({ where: { id: table.id }, data: { status: "RUNNING" } });
  await prisma.publicStartRequest.update({
    where: { id },
    data: { status: "APPROVED", approvedById: auth.user.id, approvedAt: new Date(), sessionId: session.id },
  });
  broadcastTableUpdate({ tableId: table.id, status: "RUNNING", sessionId: session.id }, table.id);
  await writeAuditLog({ actorId: auth.user.id, action: "QR_START_APPROVED", sessionId: session.id, after: { requestId: id, tableId: table.id } });
  return NextResponse.json({ sessionId: session.id, status: "APPROVED" });
}, [Role.STAFF, Role.SUPER_ADMIN]);
