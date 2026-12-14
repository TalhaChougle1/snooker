import { NextRequest, NextResponse } from "next/server";
import { Role } from "@prisma/client";
import prisma from "@/lib/db";
import { withAuth } from "@/lib/auth";
import { calculateBill } from "@/lib/billing";
import { assertBranchAccess } from "@/lib/branches";
import { calculatePercentageDiscount, isOfferCurrentlyValid } from "@/lib/offers";

export const GET = withAuth(async (request, auth, params) => {
  const sessionId = params?.sessionId;
  if (!sessionId) return NextResponse.json({ error: "Missing sessionId" }, { status: 400 });

  const session = await prisma.tableSession.findUnique({
    where: { id: sessionId },
    include: { rateSnapshot: true, customer: { include: { membership: true } }, table: true },
  });
  if (!session) return NextResponse.json({ error: "Session not found" }, { status: 404 });
  if (!(await assertBranchAccess(request, auth, session.branchId))) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const membershipConfig = session.customer?.membership
    ? await prisma.membershipConfig.findUnique({ where: { tier: session.customer.membership.tier } })
    : null;

  const memberDiscountPct = (!session.noDiscount && !session.customer?.noDiscount && membershipConfig)
    ? membershipConfig.tableDiscountPct
    : 0;
  const memberFreePlayMins = session.customer?.membership
    ? Math.max(0, (membershipConfig?.freePlayMinutes ?? 0) - (session.customer.membership.freePlayUsedMins ?? 0))
    : 0;
  const profile = await prisma.clubProfile.findUnique({ where: { branchId: session.branchId! } });
  const coupon = new URL(request.url).searchParams.get("coupon");
  const offers = await prisma.offer.findMany({
    where: { branchId: session.branchId!, isActive: true, applicability: { in: ["TABLE", "BOTH"] } },
  });
  const tier = session.customer?.membership?.tier ?? "NONE";
  const eligibleOffer = offers
    .filter((offer) => {
      if (coupon && offer.couponCode !== coupon) return false;
      if (!coupon && offer.couponCode) return false;
      if (offer.minTier !== "NONE" && offer.minTier !== tier) return false;
      return isOfferCurrentlyValid({
        weekdaysJson: offer.weekdaysJson,
        startTime: offer.startTime,
        endTime: offer.endTime,
        validFrom: offer.validFrom,
        validUntil: offer.validUntil,
      });
    })
    .sort((a, b) => b.percentage - a.percentage || b.valuePaise - a.valuePaise)[0];

  const now = new Date();
  const input = {
    mode: session.billingMode,
    gameType: session.gameType,
    startedAt: session.startedAt,
    endedAt: session.endedAt ?? now,
    pauseIntervals: session.pausedAt ? [{ start: session.pausedAt, end: now }] : [],
    extensions: [],
    frameCount: session.frameCount,
    rateSnapshot: session.rateSnapshot,
    memberDiscountPct,
    noDiscount: session.noDiscount,
    memberFreePlayRemainingMins: memberFreePlayMins,
    minimumBillPaise: session.table.type === "VIP" ? session.table.minimumBillPaise : 0,
    gstTablePct: profile?.gstTablePct ?? 18,
  };
  const preliminary = calculateBill(input);
  const offerDiscountPaise = eligibleOffer
    ? eligibleOffer.kind === "PERCENTAGE"
      ? calculatePercentageDiscount(preliminary.subtotalPaise, eligibleOffer.percentage)
      : eligibleOffer.valuePaise
    : 0;
  const billResult = eligibleOffer
    ? calculateBill({ ...input, offerDiscountPaise, offerName: eligibleOffer.name })
    : preliminary;

  return NextResponse.json(billResult);
}, [Role.STAFF, Role.SUPER_ADMIN]);
