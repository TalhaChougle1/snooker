import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { Role, PaymentMethod } from "@prisma/client";
import prisma from "@/lib/db";
import { withAuth } from "@/lib/auth";
import { writeAuditLog } from "@/lib/audit";
import { getPaymentProvider } from "@/lib/providers";
import { broadcastTableUpdate } from "@/lib/sse";
import { assertBranchAccess } from "@/lib/branches";
import argon2 from "argon2";
import { issueCredit, CreditLimitExceededError } from "@/lib/credit";
import { applyStampUnlock, stampsForPaidSession } from "@/lib/stamps";

const schema = z.object({
  method: z.nativeEnum(PaymentMethod),
  providerRef: z.string().optional(),
  amountPaise: z.number().int().positive().optional(),
  creditPassword: z.string().optional(),
});

export const POST = withAuth(async (request, auth, params) => {
  const sessionId = params?.sessionId;
  if (!sessionId) return NextResponse.json({ error: "Missing sessionId" }, { status: 400 });

  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid body" }, { status: 400 }); }

  const parsed = schema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });

  const { method, providerRef, amountPaise: requestedAmount, creditPassword } = parsed.data;

  const bill = await prisma.bill.findUnique({
    where: { sessionId },
    include: { session: true, payments: true },
  });
  if (!bill) return NextResponse.json({ error: "Bill not found" }, { status: 404 });
  if (!(await assertBranchAccess(request, auth, bill.branchId))) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  if (bill.isVoided) return NextResponse.json({ error: "Bill is voided" }, { status: 409 });

  // Server-side amount — never use client's amount
  const alreadyPaid = bill.payments.reduce((sum, p) => sum + p.amountPaise, 0);
  const outstanding = Math.max(0, bill.totalPaise - alreadyPaid);
  const amountPaise = requestedAmount ?? outstanding;
  if (amountPaise <= 0 || amountPaise > outstanding) {
    return NextResponse.json({ error: "Payment amount must be within the outstanding balance" }, { status: 422 });
  }
  if (method === PaymentMethod.CREDIT) {
    if (!creditPassword) return NextResponse.json({ error: "Credit password required" }, { status: 400 });
    const staff = await prisma.user.findUnique({ where: { id: auth.user.id } });
    if (!staff?.creditPasswordHash) return NextResponse.json({ error: "No credit password set" }, { status: 403 });
    if (staff.creditLockedUntil && staff.creditLockedUntil > new Date()) {
      return NextResponse.json({ error: "Credit actions are locked" }, { status: 423 });
    }
    let valid = false;
    try { valid = await argon2.verify(staff.creditPasswordHash, creditPassword); } catch {}
    if (!valid) {
      const attempts = (staff.wrongCreditAttempts ?? 0) + 1;
      if (attempts >= 3) {
        await prisma.user.update({ where: { id: staff.id }, data: { wrongCreditAttempts: 0, creditLockedUntil: new Date(Date.now() + 15 * 60 * 1000) } });
        await writeAuditLog({ actorId: staff.id, action: "CREDIT_LOCKED" });
      } else {
        await prisma.user.update({ where: { id: staff.id }, data: { wrongCreditAttempts: attempts } });
      }
      return NextResponse.json({ error: "Invalid credit password" }, { status: 403 });
    }
    await prisma.user.update({ where: { id: staff.id }, data: { wrongCreditAttempts: 0 } });
    const customerId = bill.session.customerId;
    if (!customerId) return NextResponse.json({ error: "Credit requires an identified customer" }, { status: 422 });
    try {
      await issueCredit({
        customerId,
        staffId: auth.user.id,
        amountPaise,
        reason: `Counter bill ${bill.billNumber}`,
        sessionId,
        phone: "",
      });
    } catch (error) {
      if (error instanceof CreditLimitExceededError) return NextResponse.json({ error: error.message }, { status: 422 });
      throw error;
    }
  }

  let verifiedRef = providerRef ?? "CASH";
  if (method !== PaymentMethod.CASH && method !== PaymentMethod.CREDIT) {
    const provider = getPaymentProvider();
    const result = await provider.verifyPayment({ orderId: bill.id, providerRef: providerRef ?? "", signature: undefined });
    if (!result.verified) return NextResponse.json({ error: "Payment verification failed" }, { status: 402 });
    verifiedRef = providerRef ?? "MOCK_REF";
  }

  const now = new Date();
  const payment = await prisma.payment.create({
    data: {
      branchId: bill.branchId,
      billId: bill.id,
      method,
      amountPaise,
      providerRef: verifiedRef,
      verifiedAt: now,
    },
  });

  const paidAfter = alreadyPaid + amountPaise;
  await prisma.bill.update({
    where: { id: bill.id },
    data: { finalizedAt: paidAfter >= bill.totalPaise ? now : null, status: paidAfter >= bill.totalPaise ? "FINAL" : "DRAFT" },
  });
  await prisma.sessionSplit.updateMany({
    where: { sessionId, immutable: false },
    data: { immutable: paidAfter >= bill.totalPaise },
  });

  if (paidAfter >= bill.totalPaise) {
    const paidSession = await prisma.tableSession.findUnique({
      where: { id: sessionId },
      include: { customer: { include: { membership: true } } },
    });
    if (paidSession?.customerId && paidSession.customer) {
      const customerId = paidSession.customerId;
      await prisma.$transaction(async (tx) => {
        const existingEvent = await tx.stampEvent.findUnique({ where: { sessionId } });
        const award = stampsForPaidSession({
          premium: paidSession.customer!.membership?.tier === "PREMIUM",
          paidSessionId: sessionId,
          existingSessionEvent: Boolean(existingEvent),
        });
        if (award > 0) {
          const branchId = paidSession.branchId ?? bill.branchId;
          if (!branchId) return;
          const config = await tx.stampCardConfig.findUnique({ where: { branchId } });
          const unlockCount = config?.unlockCount ?? 10;
          const card = await tx.customerStampCard.upsert({
            where: { branchId_customerId: { branchId, customerId } },
            update: {},
            create: { branchId, customerId, stamps: 0, rewards: 0 },
          });
          const unlocked = applyStampUnlock(card.stamps + award, unlockCount);
          await tx.customerStampCard.update({
            where: { id: card.id },
            data: {
              stamps: unlocked.remainingStamps,
              rewards: { increment: unlocked.unlockedRewards },
            },
          });
          await tx.stampEvent.create({
            data: {
              branchId,
              cardId: card.id,
              sessionId,
              stampsAdded: award,
              kind: paidSession.customer!.membership?.tier === "PREMIUM" ? "PREMIUM_DOUBLE" : "QUALIFIED_PAID_SESSION",
            },
          });
          await tx.user.update({
            where: { id: customerId },
            data: {
              lastVisitAt: new Date(),
              totalVisits: { increment: 1 },
              totalSpendPaise: { increment: bill.totalPaise },
            },
          });
          await writeAuditLog({
            actorId: auth.user.id,
            action: "STAMP_AWARDED",
            sessionId,
            after: { customerId, stampsAdded: award, rewardsUnlocked: unlocked.unlockedRewards },
            tx,
          });
        }
      });
    }
  }

  // If session table is in TIME_OVER and now paid, return to FREE
  const session = await prisma.tableSession.findUnique({ where: { id: sessionId }, include: { table: true } });
  if (session?.table.status === "TIME_OVER" || session?.table.status === "FREE") {
    await prisma.table.update({ where: { id: session.tableId }, data: { status: "FREE" } });
    broadcastTableUpdate({ tableId: session.tableId, status: "FREE" }, session.tableId);
  }

  await writeAuditLog({
    actorId: auth.user.id,
    action: "PAYMENT_TAKEN",
    sessionId,
    after: { method, amountPaise, paymentId: payment.id },
  });

  return NextResponse.json({ payment, totalPaise: amountPaise });
}, [Role.STAFF, Role.SUPER_ADMIN]);
