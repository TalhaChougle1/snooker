import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import prisma from "@/lib/db";
import { resolvePublicTable } from "@/lib/public-qr";
import { checkPublicQrRateLimit } from "@/lib/qr";
import { writeAuditLog } from "@/lib/audit";
import { computeTimerState } from "@/lib/timer";

export async function GET(request: NextRequest, context: { params: Promise<{ token: string }> }) {
  const { token } = await context.params;
  const ip = request.headers.get("x-forwarded-for") ?? "public";
  if (!checkPublicQrRateLimit(`qr-get:${ip}:${token.slice(0, 16)}`)) {
    return NextResponse.json({ error: "Too many requests" }, { status: 429 });
  }
  const record = await resolvePublicTable(token);
  if (!record) return NextResponse.json({ error: "Invalid or revoked QR" }, { status: 404 });

  const table = record.table;
  const session = await prisma.tableSession.findFirst({
    where: { tableId: table.id, endedAt: null, isVoided: false },
    orderBy: { startedAt: "desc" },
    include: {
      rateSnapshot: true,
      bill: { select: { id: true, billNumber: true, totalPaise: true, status: true, payments: { select: { amountPaise: true } } } },
    },
  });
  const bill = session?.bill ?? null;
  const outstandingPaise = bill
    ? Math.max(0, bill.totalPaise - bill.payments.reduce((sum, payment) => sum + payment.amountPaise, 0))
    : 0;

  return NextResponse.json({
    table: { name: table.name, type: table.type, status: table.status },
    session: session ? {
      status: session.endedAt ? "ENDED" : table.status,
      billingMode: session.billingMode,
      startedAt: session.startedAt,
      frameCount: session.frameCount,
      timerState: computeTimerState(session, new Date()),
    } : null,
    bill: bill ? { billNumber: bill.billNumber, outstandingPaise, status: bill.status } : null,
  });
}
