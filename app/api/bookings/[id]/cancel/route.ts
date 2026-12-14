import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { Role } from "@prisma/client";
import prisma from "@/lib/db";
import { withAuth } from "@/lib/auth";
import { writeAuditLog } from "@/lib/audit";
import { getPaymentProvider } from "@/lib/providers";

const schema = z.object({ reason: z.string().optional() });

export const PATCH = withAuth(async (request, auth, params) => {
  const id = params?.id;
  if (!id) return NextResponse.json({ error: "Missing booking id" }, { status: 400 });

  const booking = await prisma.booking.findUnique({
    where: { id },
    include: { customer: { include: { membership: true } } },
  });
  if (!booking) return NextResponse.json({ error: "Booking not found" }, { status: 404 });
  if (booking.status !== "CONFIRMED") return NextResponse.json({ error: "Booking cannot be cancelled" }, { status: 409 });

  // Customers can only cancel their own bookings
  if (auth.user.role === Role.CUSTOMER && booking.customerId !== auth.user.id) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  let body: unknown;
  try { body = await request.json(); } catch { body = {}; }
  const parsed = schema.safeParse(body);
  const reason = parsed.success ? (parsed.data.reason ?? "") : "";

  const now = new Date();
  const msUntilSlot = booking.slotStart.getTime() - now.getTime();
  const hoursUntilSlot = msUntilSlot / 3_600_000;

  // Check free late cancellation from membership
  let freeLateCancel = 0;
  if (booking.customer.membership) {
    const tierConfig = await prisma.membershipConfig.findUnique({ where: { tier: booking.customer.membership.tier } });
    const usedThisMonth = booking.customer.membership.lateCancellations ?? 0;
    if (tierConfig && usedThisMonth < tierConfig.freeLateCancel) freeLateCancel = 1;
  }

  let refundPaise: number;
  if (hoursUntilSlot > 1) {
    refundPaise = booking.advancePaise; // full refund
  } else if (freeLateCancel > 0) {
    refundPaise = booking.advancePaise; // free late cancel
    await prisma.membership.update({
      where: { userId: booking.customerId },
      data: { lateCancellations: { increment: 1 } },
    });
  } else {
    refundPaise = Math.floor(booking.advancePaise * 0.5); // 50%
  }

  // Process refund via provider
  let refundRef: string | undefined;
  if (refundPaise > 0 && booking.advancePaid && booking.advancePaymentId) {
    const provider = getPaymentProvider();
    const result = await provider.refund({ providerRef: booking.advancePaymentId, amountPaise: refundPaise, reason: "Booking cancellation" });
    refundRef = result.refundRef;
  }

  const refundedAt = refundPaise > 0 ? now : undefined;

  await prisma.booking.update({
    where: { id },
    data: { status: "CANCELLED", cancelledAt: now, cancelReason: reason, refundPaise, refundedAt },
  });

  await writeAuditLog({
    actorId: auth.user.id, action: "BOOKING_CANCELLED",
    after: { bookingId: id, refundPaise, hoursUntilSlot: hoursUntilSlot.toFixed(2) },
  });
  if (refundPaise > 0) {
    await writeAuditLog({ actorId: auth.user.id, action: "REFUND_PROCESSED", after: { bookingId: id, refundPaise, refundRef } });
  }

  return NextResponse.json({ ok: true, refundPaise });
}, [Role.STAFF, Role.SUPER_ADMIN, Role.CUSTOMER]);
