import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { Role, PaymentMethod } from "@prisma/client";
import argon2 from "argon2";
import prisma from "@/lib/db";
import { withAuth } from "@/lib/auth";
import { writeAuditLog } from "@/lib/audit";
import { issueCredit, CreditLimitExceededError } from "@/lib/credit";
import { createAlert } from "@/lib/alerts";
import { broadcastTableUpdate } from "@/lib/sse";
import { getPaymentProvider } from "@/lib/providers";

const schema = z.object({
  addedMinutes: z.number().int().positive(),
  paymentMethod: z.nativeEnum(PaymentMethod),
  creditPassword: z.string().optional(),
  amountPaise: z.number().int().nonnegative().optional(), // for credit amount
});

export const PATCH = withAuth(async (request, auth, params) => {
  const id = params?.id;
  if (!id) return NextResponse.json({ error: "Missing session id" }, { status: 400 });

  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid body" }, { status: 400 }); }
  const parsed = schema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });

  const { addedMinutes, paymentMethod, creditPassword, amountPaise } = parsed.data;

  const session = await prisma.tableSession.findUnique({
    where: { id },
    include: { customer: true },
  });
  if (!session) return NextResponse.json({ error: "Session not found" }, { status: 404 });
  if (session.endedAt) return NextResponse.json({ error: "Session already ended" }, { status: 409 });

  const prevMinutes = session.bookedMinutes ?? 0;

  if (paymentMethod === PaymentMethod.CREDIT) {
    if (!creditPassword) return NextResponse.json({ error: "Credit password required" }, { status: 400 });
    if (!session.customerId) return NextResponse.json({ error: "No customer on session for credit" }, { status: 400 });

    // Verify credit password
    const staff = await prisma.user.findUnique({ where: { id: auth.user.id } });
    if (!staff?.creditPasswordHash) return NextResponse.json({ error: "No credit password set" }, { status: 403 });
    if (staff.creditLockedUntil && staff.creditLockedUntil > new Date()) {
      return NextResponse.json({ error: "Credit actions locked" }, { status: 423 });
    }

    let valid = false;
    try { valid = await argon2.verify(staff.creditPasswordHash, creditPassword); } catch { /* */ }

    if (!valid) {
      const newAttempts = (staff.wrongCreditAttempts ?? 0) + 1;
      if (newAttempts >= 3) {
        const lockedUntil = new Date(Date.now() + 15 * 60 * 1000);
        await prisma.user.update({ where: { id: staff.id }, data: { wrongCreditAttempts: 0, creditLockedUntil: lockedUntil } });
        await createAlert("WRONG_CREDIT_PASSWORD", `Staff ${staff.name} credit locked after 3 wrong attempts`, staff.id, staff.id);
      } else {
        await prisma.user.update({ where: { id: staff.id }, data: { wrongCreditAttempts: newAttempts } });
      }
      await writeAuditLog({ actorId: auth.user.id, action: "WRONG_CREDIT_PASSWORD" });
      return NextResponse.json({ error: "Invalid credit password" }, { status: 403 });
    }

    await prisma.user.update({ where: { id: staff.id }, data: { wrongCreditAttempts: 0 } });

    try {
      const customer = await prisma.user.findUnique({ where: { id: session.customerId } });
      await issueCredit({
        customerId: session.customerId,
        staffId: auth.user.id,
        amountPaise: amountPaise ?? 0,
        reason: `Extension: +${addedMinutes} min`,
        sessionId: id,
        phone: customer?.phone ?? "",
      });
    } catch (err) {
      if (err instanceof CreditLimitExceededError) return NextResponse.json({ error: err.message }, { status: 422 });
      throw err;
    }
  } else {
    // Verify payment
    const provider = getPaymentProvider();
    const result = await provider.verifyPayment({ orderId: id, providerRef: "extension", signature: undefined });
    if (!result.verified) return NextResponse.json({ error: "Payment verification failed" }, { status: 402 });
  }

  // Extend the session
  await prisma.sessionExtension.create({
    data: { sessionId: id, addedMinutes, approvedBy: auth.user.id, paymentMethod },
  });
  await prisma.tableSession.update({
    where: { id },
    data: {
      bookedMinutes: (session.bookedMinutes ?? 0) + addedMinutes,
      // If TIME_OVER, resume the table
      ...(session.timeOverAt ? { timeOverAt: null } : {}),
    },
  });

  // If was TIME_OVER, return table to RUNNING
  const table = await prisma.table.findUnique({ where: { id: session.tableId } });
  if (table?.status === "TIME_OVER") {
    await prisma.table.update({ where: { id: session.tableId }, data: { status: "RUNNING" } });
    broadcastTableUpdate({ tableId: session.tableId, status: "RUNNING" }, session.tableId);
  }

  await writeAuditLog({
    actorId: auth.user.id, action: "SESSION_EXTEND", sessionId: id,
    before: { bookedMinutes: prevMinutes },
    after: { bookedMinutes: (session.bookedMinutes ?? 0) + addedMinutes, addedMinutes },
  });

  return NextResponse.json({ ok: true, newBookedMinutes: (session.bookedMinutes ?? 0) + addedMinutes });
}, [Role.STAFF, Role.SUPER_ADMIN]);
