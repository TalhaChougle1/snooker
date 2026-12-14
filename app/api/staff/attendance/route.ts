import { NextResponse } from "next/server";
import { z } from "zod";
import { Role, AttendanceStatus } from "@prisma/client";
import argon2 from "argon2";
import prisma from "@/lib/db";
import { withAuth } from "@/lib/auth";
import { getAttendanceFlags } from "@/lib/staff-salary";
import { writeAuditLog } from "@/lib/audit";

function dayStart(date = new Date()) {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  return d;
}

export const GET = withAuth(async (_request, auth) => {
  const entries = await prisma.attendanceEntry.findMany({
    where: { userId: auth.user.id, branchId: auth.user.branchId ?? undefined },
    orderBy: { date: "desc" },
    take: 31,
  });
  return NextResponse.json(entries);
}, [Role.STAFF, Role.KITCHEN]);

const actionSchema = z.object({
  action: z.enum(["check-in", "check-out"]),
  pin: z.string().min(4).optional(),
});

export const POST = withAuth(async (request, auth) => {
  const parsed = actionSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid attendance action" }, { status: 400 });
  if (!auth.user.branchId) return NextResponse.json({ error: "No branch assigned" }, { status: 403 });

  const profile = await prisma.staffProfile.findUnique({ where: { userId: auth.user.id } });
  if (profile?.pinHash) {
    if (!parsed.data.pin) return NextResponse.json({ error: "PIN required" }, { status: 400 });
    const valid = await argon2.verify(profile.pinHash, parsed.data.pin);
    if (!valid) return NextResponse.json({ error: "Invalid PIN" }, { status: 401 });
  }

  const date = dayStart();
  let entry = await prisma.attendanceEntry.findUnique({
    where: { branchId_userId_date: { branchId: auth.user.branchId, userId: auth.user.id, date } },
  });
  const now = new Date();

  if (parsed.data.action === "check-in") {
    if (entry?.checkInAt) return NextResponse.json({ error: "Already checked in" }, { status: 409 });
    const flags = getAttendanceFlags(now);
    entry = entry
      ? await prisma.attendanceEntry.update({ where: { id: entry.id }, data: { checkInAt: now, status: AttendanceStatus.PRESENT, pinVerified: Boolean(profile?.pinHash), isLate: flags.isLate } })
      : await prisma.attendanceEntry.create({ data: { branchId: auth.user.branchId, userId: auth.user.id, date, checkInAt: now, status: AttendanceStatus.PRESENT, pinVerified: Boolean(profile?.pinHash), isLate: flags.isLate } });
    await writeAuditLog({ actorId: auth.user.id, branchId: auth.user.branchId, action: "ATTENDANCE_CHECK_IN", after: { entryId: entry.id, checkInAt: now } });
  } else {
    if (!entry?.checkInAt) return NextResponse.json({ error: "Check in first" }, { status: 409 });
    if (entry.checkOutAt) return NextResponse.json({ error: "Already checked out" }, { status: 409 });
    const flags = getAttendanceFlags(entry.checkInAt, now);
    const workedMinutes = Math.max(0, Math.round((now.getTime() - entry.checkInAt.getTime()) / 60000));
    entry = await prisma.attendanceEntry.update({ where: { id: entry.id }, data: { checkOutAt: now, workedMinutes, isEarlyLeave: flags.isEarlyLeave } });
    await writeAuditLog({ actorId: auth.user.id, branchId: auth.user.branchId, action: "ATTENDANCE_CHECK_OUT", after: { entryId: entry.id, checkOutAt: now, workedMinutes } });
  }
  return NextResponse.json(entry);
}, [Role.STAFF, Role.KITCHEN]);
