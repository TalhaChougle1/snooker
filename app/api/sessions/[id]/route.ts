import { NextRequest, NextResponse } from "next/server";
import { Role } from "@prisma/client";
import prisma from "@/lib/db";
import { withAuth } from "@/lib/auth";
import { computeTimerState } from "@/lib/timer";
import { assertBranchAccess } from "@/lib/branches";

export const GET = withAuth(async (request, auth, params) => {
  const id = params?.id;
  if (!id) return NextResponse.json({ error: "Missing session id" }, { status: 400 });

  const session = await prisma.tableSession.findUnique({
    where: { id },
    include: {
      rateSnapshot: true,
      table: true,
      customer: { select: { id: true, name: true, phone: true } },
      extensions: true,
      bill: { include: { lineItems: true, splits: true, payments: true } },
      players: true,
    },
  });
  if (!session) return NextResponse.json({ error: "Session not found" }, { status: 404 });
  if (!(await assertBranchAccess(request, auth, session.branchId))) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const timerState = session.endedAt ? null : computeTimerState(session, new Date());

  return NextResponse.json({ ...session, timerState });
}, [Role.STAFF, Role.SUPER_ADMIN]);
