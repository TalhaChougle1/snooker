import { NextRequest, NextResponse } from "next/server";
import { Role, PaymentMethod } from "@prisma/client";
import prisma from "@/lib/db";
import { withAuth } from "@/lib/auth";
import { assertBranchAccess } from "@/lib/branches";
import { writeAuditLog } from "@/lib/audit";
import { broadcastTableUpdate } from "@/lib/sse";

export const POST = withAuth(async (request, auth, params) => {
  const id = params?.id;
  const row = await prisma.qrPaymentRequest.findUnique({ where: { id } });
  if (!row) return NextResponse.json({ error: "Payment request not found" }, { status: 404 });
  if (!(await assertBranchAccess(request, auth, row.branchId))) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  if (row.status !== "PENDING") return NextResponse.json({ error: "Payment request is not pending" }, { status: 409 });
  if (row.expiresAt < new Date()) {
    await prisma.qrPaymentRequest.update({ where: { id }, data: { status: "EXPIRED" } });
    return NextResponse.json({ error: "Payment request expired" }, { status: 410 });
  }
  const bill = await prisma.bill.findUnique({ where: { id: row.billId }, include: { payments: true, session: true } });
  if (!bill) return NextResponse.json({ error: "Bill not found" }, { status: 404 });
  const paid = bill.payments.filter((p) => p.status === "VERIFIED").reduce((sum, p) => sum + p.amountPaise, 0);
  const outstanding = Math.max(0, bill.totalPaise - paid);
  if (outstanding !== row.serverAmountPaise || outstanding <= 0) {
    await prisma.qrPaymentRequest.update({ where: { id }, data: { status: "REJECTED", rejectedAt: new Date() } });
    return NextResponse.json({ error: "Server recalculated amount no longer matches" }, { status: 409 });
  }

  const now = new Date();
  const payment = await prisma.payment.create({
    data: {
      branchId: row.branchId,
      billId: bill.id,
      method: PaymentMethod.UPI,
      amountPaise: outstanding,
      status: "VERIFIED",
      approvalState: "APPROVED",
      providerRef: row.providerRef ?? `QR-${row.id}`,
      verifiedAt: now,
    },
  });
  await prisma.qrPaymentRequest.update({
    where: { id },
    data: { status: "APPROVED", approvedById: auth.user.id, approvedAt: now },
  });
  const fullyPaid = paid + outstanding >= bill.totalPaise;
  await prisma.bill.update({
    where: { id: bill.id },
    data: { status: fullyPaid ? "FINAL" : "DRAFT", finalizedAt: fullyPaid ? now : null },
  });
  if (fullyPaid) {
    await prisma.table.update({ where: { id: row.tableId }, data: { status: "FREE" } });
    broadcastTableUpdate({ tableId: row.tableId, status: "FREE" }, row.tableId);
  }
  await writeAuditLog({ actorId: auth.user.id, action: "QR_PAYMENT_APPROVED", sessionId: row.sessionId, after: { requestId: id, amountPaise: outstanding, paymentId: payment.id } });
  return NextResponse.json({ status: "APPROVED", amountPaise: outstanding, paymentId: payment.id });
}, [Role.STAFF, Role.SUPER_ADMIN]);
