import { NextRequest, NextResponse } from "next/server";
import { Role } from "@prisma/client";
import prisma from "@/lib/db";
import { withAuth } from "@/lib/auth";
import { writeAuditLog } from "@/lib/audit";
import { broadcastTableUpdate } from "@/lib/sse";
import { calculateBill } from "@/lib/billing";
import { assertBranchAccess } from "@/lib/branches";
import { allocateBillNumber } from "@/lib/billing/number";
import { calculatePercentageDiscount, isOfferCurrentlyValid } from "@/lib/offers";

export const PATCH = withAuth(async (request, auth, params) => {
  const id = params?.id;
  if (!id) return NextResponse.json({ error: "Missing session id" }, { status: 400 });

  const session = await prisma.tableSession.findUnique({
    where: { id },
    include: { rateSnapshot: true, customer: { include: { membership: true } }, table: true },
  });
  if (!session) return NextResponse.json({ error: "Session not found" }, { status: 404 });
  if (!(await assertBranchAccess(request, auth, session.branchId))) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  if (session.endedAt) return NextResponse.json({ error: "Session already ended" }, { status: 409 });

  const now = new Date();

  // Resume from pause if needed
  let totalPausedMs = session.totalPausedMs;
  if (session.pausedAt) {
    totalPausedMs += now.getTime() - session.pausedAt.getTime();
  }

  // Compute bill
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
  const eligibleOfferCandidate = offers
    .filter((offer) => {
      if (coupon && offer.couponCode !== coupon) return false;
      if (!coupon && offer.couponCode) return false;
      if (offer.minTier !== "NONE" && offer.minTier !== tier) return false;
      return isOfferCurrentlyValid({ weekdaysJson: offer.weekdaysJson, startTime: offer.startTime, endTime: offer.endTime, validFrom: offer.validFrom, validUntil: offer.validUntil, now });
    })
    .sort((a, b) => b.percentage - a.percentage || b.valuePaise - a.valuePaise)[0];
  let eligibleOffer: typeof eligibleOfferCandidate | undefined = eligibleOfferCandidate;
  if (eligibleOfferCandidate) {
    const [totalUsage, customerUsage] = await Promise.all([
      prisma.offerUsage.count({ where: { offerId: eligibleOfferCandidate.id } }),
      session.customerId ? prisma.offerUsage.count({ where: { offerId: eligibleOfferCandidate.id, customerId: session.customerId } }) : Promise.resolve(0),
    ]);
    if ((eligibleOfferCandidate.usageLimit !== null && totalUsage >= eligibleOfferCandidate.usageLimit) ||
        (eligibleOfferCandidate.perCustomerLimit !== null && customerUsage >= eligibleOfferCandidate.perCustomerLimit)) {
      eligibleOffer = undefined;
    }
  }
  const input = {
    mode: session.billingMode,
    gameType: session.gameType,
    startedAt: session.startedAt,
    endedAt: now,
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

  const billNumber = await allocateBillNumber(session.branchId);

  const foodOrders = await prisma.foodOrder.findMany({
    where: { sessionId: id, state: { not: "CANCELLED" } },
    include: { lines: true },
  });
  const taxableFoodPaise = foodOrders.reduce(
    (sum, order) => sum + order.lines.reduce((lineSum, line) => lineSum + line.lineTotalPaise, 0),
    0,
  );
  const gstFoodPct = profile?.gstFoodPct ?? 5;
  const foodCgstPaise = Math.round(taxableFoodPaise * gstFoodPct / 200);
  const foodSgstPaise = foodCgstPaise;
  const foodTaxPaise = foodCgstPaise + foodSgstPaise;
  const combinedTotalPaise = billResult.totalPaise + taxableFoodPaise + foodTaxPaise;

  // End session and create bill in a transaction
  const bill = await prisma.$transaction(async (tx) => {
    await tx.tableSession.update({
      where: { id },
      data: { endedAt: now, totalPausedMs, pausedAt: null },
    });
    const bill = await tx.bill.create({
      data: {
        branchId: session.branchId,
        sessionId: id,
        billNumber,
        status: "DRAFT",
        subtotalPaise: billResult.subtotalPaise + taxableFoodPaise,
        discountPaise: billResult.discountPaise,
        taxableFoodPaise,
        cgstPaise: billResult.cgstPaise + foodCgstPaise,
        sgstPaise: billResult.sgstPaise + foodSgstPaise,
        totalPaise: combinedTotalPaise,
        taxableTablePaise: billResult.taxableTablePaise,
        roundOffPaise: billResult.roundOffPaise,
        minimumBillApplied: billResult.minimumBillApplied,
        clubSnapshotJson: JSON.stringify(profile ?? {}),
        rateSnapshotJson: JSON.stringify(session.rateSnapshot),
        lineItems: {
          create: billResult.lineItems.map((li) => ({
            description: li.description,
            periodStart: li.periodStart ?? null,
            periodEnd: li.periodEnd ?? null,
            amountPaise: li.amountPaise,
            isDiscount: li.isDiscount,
          })).concat(foodOrders.flatMap(order => order.lines.map(line => ({
            description: `Food: ${line.nameSnapshot} × ${line.quantity}`,
            periodStart: null,
            periodEnd: null,
            amountPaise: line.lineTotalPaise,
            isDiscount: false,
            taxablePaise: line.lineTotalPaise,
            gstPct: gstFoodPct,
            cgstPaise: Math.round(line.lineTotalPaise * gstFoodPct / 200),
            sgstPaise: Math.round(line.lineTotalPaise * gstFoodPct / 200),
          })))),
        },
      },
      include: { lineItems: true },
    });
    await tx.foodOrder.updateMany({ where: { sessionId: id, state: { not: "CANCELLED" } }, data: { billId: bill.id } });
    if (eligibleOffer) {
      await tx.offerUsage.create({
        data: { offerId: eligibleOffer.id, customerId: session.customerId, billId: bill.id },
      });
    }
    return bill;
  });

  if (eligibleOffer) {
    await writeAuditLog({
      actorId: auth.user.id,
      action: "OFFER_USED",
      sessionId: id,
      after: { offerId: eligibleOffer.id, offerName: eligibleOffer.name, discountPaise: offerDiscountPaise },
    });
  }
  await prisma.table.update({ where: { id: session.tableId }, data: { status: "FREE" } });
  broadcastTableUpdate({ tableId: session.tableId, status: "FREE" }, session.tableId);

  await writeAuditLog({ actorId: auth.user.id, action: "SESSION_END", sessionId: id, after: { totalPaise: bill.totalPaise } });

  return NextResponse.json({ session: { id, endedAt: now }, bill });
}, [Role.STAFF, Role.SUPER_ADMIN]);
