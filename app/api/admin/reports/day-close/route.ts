import { NextRequest, NextResponse } from "next/server";
import { Role } from "@prisma/client";
import { z } from "zod";
import prisma from "@/lib/db";
import { withAuth } from "@/lib/auth";
import { scopedBranchWhere } from "@/lib/branches";
import { writeAuditLog } from "@/lib/audit";
import { dayCloseDifference } from "@/lib/reports";

const closeSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  countedCashPaise: z.number().int().nonnegative(),
});
const reopenSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  reason: z.string().trim().min(3).max(500),
});

export const POST = withAuth(async (request: NextRequest, auth) => {
  const body = await request.json().catch(() => null);
  const parsed = closeSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Invalid day close data" }, { status: 400 });
  const branchWhere = scopedBranchWhere(request, auth);
  if (!branchWhere) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  if (Object.keys(branchWhere).length !== 1) return NextResponse.json({ error: "Select one branch" }, { status: 400 });
  const branchId = branchWhere.branchId!;

  const start = new Date(`${parsed.data.date}T00:00:00+05:30`);
  const end = new Date(`${parsed.data.date}T23:59:59.999+05:30`);
  const [cashPayments, corrections] = await Promise.all([
    prisma.payment.findMany({ where: { branchId, method: "CASH", status: "VERIFIED", createdAt: { gte: start, lte: end } }, select: { amountPaise: true } }),
    prisma.billCorrection.findMany({ where: { branchId, createdAt: { gte: start, lte: end } }, select: { amountPaise: true } }),
  ]);
  const expected = cashPayments.reduce((sum, payment) => sum + payment.amountPaise, 0) -
    corrections.reduce((sum, correction) => sum + correction.amountPaise, 0);
  const latest = await prisma.dayClose.findFirst({ where: { branchId, date: parsed.data.date }, orderBy: { revision: "desc" } });
  if (latest?.status === "CLOSED") return NextResponse.json({ error: "Day is already closed" }, { status: 409 });
  const revision = (latest?.revision ?? 0) + 1;
  const counted = parsed.data.countedCashPaise;
  const difference = dayCloseDifference(expected, counted);
  const snapshot = JSON.stringify({ expectedCashPaise: expected, countedCashPaise: counted, date: parsed.data.date });
  const close = await prisma.dayClose.create({
    data: { branchId, date: parsed.data.date, revision, expectedCashPaise: expected, countedCashPaise: counted, differencePaise: difference, snapshotJson: snapshot, closedById: auth.user.id },
  });
  await writeAuditLog({ actorId: auth.user.id, action: "DAY_CLOSE", branchId, before: undefined, after: { date: parsed.data.date, expectedCashPaise: expected, countedCashPaise: counted, differencePaise: difference } });
  return NextResponse.json(close);
}, [Role.SUPER_ADMIN]);

export const PATCH = withAuth(async (request: NextRequest, auth) => {
  const body = await request.json().catch(() => null);
  const parsed = reopenSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Invalid reopen reason" }, { status: 400 });
  const branchWhere = scopedBranchWhere(request, auth);
  if (!branchWhere || Object.keys(branchWhere).length !== 1) return NextResponse.json({ error: "Select one branch" }, { status: 400 });
  const branchId = branchWhere.branchId!;
  const close = await prisma.dayClose.findFirst({ where: { branchId, date: parsed.data.date }, orderBy: { revision: "desc" } });
  if (!close || close.status === "REOPENED") return NextResponse.json({ error: "Closed day not found" }, { status: 409 });
  await prisma.dayCloseReopen.create({ data: { branchId, dayCloseId: close.id, reason: parsed.data.reason, reopenedById: auth.user.id } });
  await prisma.dayClose.update({ where: { id: close.id }, data: { status: "REOPENED" } });
  await writeAuditLog({ actorId: auth.user.id, action: "DAY_CLOSE_REOPEN", branchId, after: { date: parsed.data.date, reason: parsed.data.reason, dayCloseId: close.id } });
  return NextResponse.json({ reopened: true, reason: parsed.data.reason });
}, [Role.SUPER_ADMIN]);
