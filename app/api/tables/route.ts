import { NextResponse } from "next/server";
import { Role } from "@prisma/client";
import prisma from "@/lib/db";
import { withAuth } from "@/lib/auth";
import { computeTimerState } from "@/lib/timer";
import { startTimerJob } from "@/lib/timer-job";
import { scopedBranchWhere } from "@/lib/branches";

startTimerJob();

export const GET = withAuth(async (request, auth) => {
  const now = new Date();
  const scope = scopedBranchWhere(request, auth);
  if (!scope) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const tables = await prisma.table.findMany({
    where: scope,
    orderBy: { number: "asc" },
    include: {
      branch: { select: { name: true } },
      sessions: {
        where: { endedAt: null, isVoided: false },
        take: 1,
        orderBy: { startedAt: "desc" },
        include: { rateSnapshot: true, customer: { select: { id: true, name: true } } },
      },
      bookings: {
        where: { status: "CONFIRMED", slotEnd: { gte: new Date(now.getTime() - 30 * 60_000) } },
        take: 1,
        orderBy: { slotStart: "asc" },
        include: { customer: { select: { id: true, name: true, phone: true } } },
      },
    },
  });

  const result = tables.map((t) => {
    const session = t.sessions[0] ?? null;
    const booking = t.bookings[0] ?? null;
    const timerState = session ? computeTimerState(session, now) : null;
    return {
      id: t.id,
      number: t.number,
      name: t.name,
      branchName: t.branch?.name ?? null,
      type: t.type,
      status: t.status,
      session: session
        ? {
            id: session.id,
            billingMode: session.billingMode,
            gameType: session.gameType,
            startedAt: session.startedAt,
            frameCount: session.frameCount,
            customer: session.customer,
          }
        : null,
      booking: booking
        ? {
            id: booking.id,
            slotStart: booking.slotStart,
            slotEnd: booking.slotEnd,
            billingMode: booking.billingMode,
            gameType: booking.gameType,
            customer: booking.customer,
          }
        : null,
      timerState,
    };
  });

  return NextResponse.json(result);
}, [Role.STAFF, Role.SUPER_ADMIN]);
