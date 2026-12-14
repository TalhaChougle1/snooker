import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { Role, BillingMode, GameType, BookingStatus } from "@prisma/client";
import prisma from "@/lib/db";
import { withAuth } from "@/lib/auth";
import { writeAuditLog } from "@/lib/audit";

const schema = z.object({
  tableId: z.string(),
  customerId: z.string(),
  slotStart: z.string().datetime(),
  slotEnd: z.string().datetime(),
  billingMode: z.nativeEnum(BillingMode),
  gameType: z.nativeEnum(GameType),
});

export const GET = withAuth(async (request, auth) => {
  const { searchParams } = new URL(request.url);
  const date = searchParams.get("date");
  const tableId = searchParams.get("tableId") ?? undefined;
  const status = searchParams.get("status") as BookingStatus | null;

  const where: Record<string, unknown> = {};
  if (tableId) where.tableId = tableId;
  if (status) where.status = status;
  if (date) {
    const d = new Date(date);
    const next = new Date(d.getTime() + 86_400_000);
    where.slotStart = { gte: d, lt: next };
  }
  // Customers see only their own bookings
  if (auth.user.role === Role.CUSTOMER) where.customerId = auth.user.id;

  const bookings = await prisma.booking.findMany({
    where,
    orderBy: { slotStart: "asc" },
    include: {
      table: { select: { id: true, number: true, name: true } },
      customer: { select: { id: true, name: true, phone: true } },
    },
  });

  return NextResponse.json(bookings);
}, [Role.STAFF, Role.SUPER_ADMIN, Role.CUSTOMER]);

export const POST = withAuth(async (request, auth) => {
  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid body" }, { status: 400 }); }

  const parsed = schema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });

  const { tableId, customerId, slotStart: slotStartStr, slotEnd: slotEndStr, billingMode, gameType } = parsed.data;
  const slotStart = new Date(slotStartStr);
  const slotEnd = new Date(slotEndStr);

  // Customers can only book for themselves
  if (auth.user.role === Role.CUSTOMER && customerId !== auth.user.id) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  // Check booking window for customer's membership
  if (auth.user.role === Role.CUSTOMER) {
    const membership = await prisma.membership.findUnique({ where: { userId: customerId } });
    const tierConfig = membership
      ? await prisma.membershipConfig.findUnique({ where: { tier: membership.tier } })
      : await prisma.membershipConfig.findUnique({ where: { tier: "NONE" } });
    const windowDays = tierConfig?.bookingWindowDays ?? 1;
    const maxDate = new Date(Date.now() + windowDays * 86_400_000);
    if (slotStart > maxDate) {
      return NextResponse.json({ error: `Your membership allows booking up to ${windowDays} days ahead` }, { status: 422 });
    }
  }

  // Calculate advance required
  const rateConfig = await prisma.rateConfig.findFirst({ where: { isActive: true } });
  const advancePct = rateConfig?.defaultAdvancePct ?? 50;
  const advancePaise = 0; // For demo, advance is recorded but not charged via mock

  // Slot conflict check in a transaction
  const booking = await prisma.$transaction(async (tx) => {
    const conflict = await tx.booking.findFirst({
      where: {
        tableId,
        status: { in: ["CONFIRMED", "RUNNING"] },
        slotStart: { lt: slotEnd },
        slotEnd: { gt: slotStart },
      },
    });
    if (conflict) throw new Error("SLOT_CONFLICT");

    return tx.booking.create({
      data: {
        tableId,
        customerId,
        createdByStaff: auth.user.role !== Role.CUSTOMER ? auth.user.id : null,
        slotStart,
        slotEnd,
        billingMode,
        gameType,
        advancePaise,
        advancePaid: false,
      },
      include: { table: { select: { number: true, name: true } } },
    });
  });

  await writeAuditLog({
    actorId: auth.user.id, action: "BOOKING_CREATED",
    after: { bookingId: booking.id, tableId, slotStart: slotStart.toISOString() },
  });

  return NextResponse.json(booking, { status: 201 });
}, [Role.STAFF, Role.SUPER_ADMIN, Role.CUSTOMER]);
