import { NextResponse } from "next/server";
import { z } from "zod";
import { Role, AttendanceStatus } from "@prisma/client";
import prisma from "@/lib/db";
import { withAuth } from "@/lib/auth";
import { scopedBranchWhere, assertBranchAccess } from "@/lib/branches";
import { writeAuditLog } from "@/lib/audit";

export const GET = withAuth(async (request, auth) => {
  const { searchParams } = new URL(request.url);
  const month = searchParams.get("month");
  const branchWhere = scopedBranchWhere(request, auth);
  if (!branchWhere) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const where: Record<string, unknown> = { ...branchWhere };
  if (month && /^\d{4}-\d{2}$/.test(month)) {
    const start = new Date(`${month}-01T00:00:00.000Z`);
    const end = new Date(start);
    end.setUTCMonth(end.getUTCMonth() + 1);
    where.date = { gte: start, lt: end };
  }
  const entries = await prisma.attendanceEntry.findMany({
    where,
    include: { user: { select: { id: true, name: true, email: true, role: true } }, branch: { select: { id: true, name: true } } },
    orderBy: [{ date: "desc" }, { user: { name: "asc" } }],
  });
  return NextResponse.json(entries);
}, [Role.SUPER_ADMIN]);

const leaveSchema = z.object({
  userId: z.string().min(1),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  reason: z.string().optional(),
});

export const POST = withAuth(async (request, auth) => {
  const parsed = leaveSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid leave data" }, { status: 400 });
  const target = await prisma.user.findUnique({ where: { id: parsed.data.userId } });
  if (!target?.branchId) return NextResponse.json({ error: "Staff member not found" }, { status: 404 });
  if (!(await assertBranchAccess(request, auth, target.branchId))) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const date = new Date(`${parsed.data.date}T00:00:00.000Z`);
  await prisma.leaveEntry.upsert({
    where: { branchId_userId_date: { branchId: target.branchId, userId: target.id, date } },
    update: { reason: parsed.data.reason },
    create: { branchId: target.branchId, userId: target.id, date, reason: parsed.data.reason },
  });
  const entry = await prisma.attendanceEntry.upsert({
    where: { branchId_userId_date: { branchId: target.branchId, userId: target.id, date } },
    update: { status: AttendanceStatus.LEAVE, leaveMarked: true, notes: parsed.data.reason, checkInAt: null, checkOutAt: null, workedMinutes: 0 },
    create: { branchId: target.branchId, userId: target.id, date, status: AttendanceStatus.LEAVE, leaveMarked: true, notes: parsed.data.reason },
  });
  await writeAuditLog({ actorId: auth.user.id, branchId: target.branchId, action: "ATTENDANCE_LEAVE_MARKED", after: { entryId: entry.id, userId: target.id, date: parsed.data.date } });
  return NextResponse.json(entry);
}, [Role.SUPER_ADMIN]);
