import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import QRCode from "qrcode";
import prisma from "@/lib/db";
import { resolvePublicTable } from "@/lib/public-qr";
import { checkPublicQrRateLimit } from "@/lib/qr";
import { QrActionType } from "@prisma/client";

const schema = z.object({
  amountPaise: z.number().int().positive().optional(),
  providerRef: z.string().trim().max(120).optional(),
});

export async function POST(request: NextRequest, context: { params: Promise<{ token: string }> }) {
  const { token } = await context.params;
  const ip = request.headers.get("x-forwarded-for") ?? "public";
  if (!checkPublicQrRateLimit(`qr-payment:${ip}`, 10, 60_000)) return NextResponse.json({ error: "Too many requests" }, { status: 429 });
  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid body" }, { status: 400 }); }
  const parsed = schema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  const record = await resolvePublicTable(token);
  if (!record) return NextResponse.json({ error: "Invalid or revoked QR" }, { status: 404 });

  const session = await prisma.tableSession.findFirst({
    where: { tableId: record.tableId, endedAt: null, isVoided: false },
    orderBy: { startedAt: "desc" },
  });
  if (!session) return NextResponse.json({ error: "No open session" }, { status: 409 });
  const bill = await prisma.bill.findUnique({ where: { sessionId: session.id }, include: { payments: true, branch: true } });
  if (!bill || bill.isVoided) return NextResponse.json({ error: "Bill unavailable" }, { status: 409 });
  const alreadyPaid = bill.payments
    .filter((payment) => payment.status === "VERIFIED")
    .reduce((sum, payment) => sum + payment.amountPaise, 0);
  const outstandingPaise = Math.max(0, bill.totalPaise - alreadyPaid);
  if (outstandingPaise <= 0) return NextResponse.json({ error: "Bill already paid" }, { status: 409 });
  if (parsed.data.amountPaise !== undefined && parsed.data.amountPaise !== outstandingPaise) {
    return NextResponse.json({ error: "Payment amount changed; use the server-calculated total" }, { status: 422 });
  }

  const pending = await prisma.qrPaymentRequest.findFirst({
    where: { sessionId: session.id, status: "PENDING", expiresAt: { gt: new Date() } },
  });
  if (pending) return NextResponse.json({ id: pending.id, status: pending.status, amountPaise: pending.serverAmountPaise }, { status: 200 });

  const created = await prisma.qrPaymentRequest.create({
    data: {
      branchId: record.branchId,
      tableId: record.tableId,
      sessionId: session.id,
      billId: bill.id,
      submittedAmountPaise: parsed.data.amountPaise ?? outstandingPaise,
      serverAmountPaise: outstandingPaise,
      providerRef: parsed.data.providerRef ?? null,
      expiresAt: new Date(Date.now() + 30 * 60_000),
    },
  });
  await prisma.qrActionAudit.create({
    data: { branchId: record.branchId, tableId: record.tableId, action: QrActionType.PAYMENT, entityId: created.id, ipAddress: ip, details: "{}" },
  });

  const clubName = bill.branch?.name ?? "The Ace Lounge";
  const vpa = process.env.UPI_VPA ?? "ace-lounge@upi";
  const upi = `upi://pay?pa=${encodeURIComponent(vpa)}&pn=${encodeURIComponent(clubName)}&am=${(outstandingPaise / 100).toFixed(2)}&tn=${encodeURIComponent(bill.billNumber)}`;
  const qrDataUrl = await QRCode.toDataURL(upi, { width: 320, margin: 2 });
  return NextResponse.json({
    id: created.id,
    status: created.status,
    amountPaise: outstandingPaise,
    upi,
    qrDataUrl,
  }, { status: 201 });
}
