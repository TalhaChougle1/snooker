import { NextResponse } from "next/server";
import { z } from "zod";
import { Role, RewardType } from "@prisma/client";
import prisma from "@/lib/db";
import { withAuth } from "@/lib/auth";
import { assertBranchAccess } from "@/lib/branches";
import { writeAuditLog } from "@/lib/audit";

export const GET = withAuth(async (request, auth, params) => {
  const customerId = params?.customerId;
  if (!customerId) return NextResponse.json({ error: "Missing customer" }, { status: 400 });
  if (auth.user.role === Role.CUSTOMER && auth.user.id !== customerId) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const branchId = auth.user.role === Role.STAFF || auth.user.role === Role.KITCHEN
    ? auth.user.branchId
    : new URL(request.url).searchParams.get("branchId") ?? auth.user.branchId;
  if (!(await assertBranchAccess(request, auth, branchId))) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  if (!branchId) return NextResponse.json({ error: "Branch required" }, { status: 400 });
  const [card, config] = await Promise.all([
    prisma.customerStampCard.findUnique({ where: { branchId_customerId: { branchId, customerId } } }),
    prisma.stampCardConfig.findUnique({ where: { branchId } }),
  ]);
  return NextResponse.json({
    card: card ?? { stamps: 0, rewards: 0, redeemed: 0 },
    config: config ?? { unlockCount: 10, rewardType: "FREE_FRAME", rewardValuePaise: 0 },
  });
}, [Role.STAFF, Role.SUPER_ADMIN, Role.CUSTOMER]);

const redeemSchema = z.object({
  sessionId: z.string().optional(),
  billId: z.string().optional(),
});

export const POST = withAuth(async (request, auth, params) => {
  const customerId = params?.customerId;
  if (!customerId) return NextResponse.json({ error: "Missing customer" }, { status: 400 });
  if (auth.user.role === Role.CUSTOMER && auth.user.id !== customerId) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid body" }, { status: 400 }); }
  const parsed = redeemSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  const branchId = auth.user.role === Role.STAFF ? auth.user.branchId : new URL(request.url).searchParams.get("branchId") ?? auth.user.branchId;
  if (!branchId) return NextResponse.json({ error: "Branch required" }, { status: 400 });
  if (!(await assertBranchAccess(request, auth, branchId))) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const result = await prisma.$transaction(async (tx) => {
    const card = await tx.customerStampCard.findUnique({ where: { branchId_customerId: { branchId, customerId } } });
    if (!card || card.rewards < 1) throw new Error("NO_REWARD");
    const config = await tx.stampCardConfig.findUnique({ where: { branchId } });
    const updated = await tx.customerStampCard.update({
      where: { id: card.id },
      data: { rewards: { decrement: 1 }, redeemed: { increment: 1 } },
    });
    if (parsed.data.billId) {
      const bill = await tx.bill.findUnique({ where: { id: parsed.data.billId } });
      const rewardAmount = bill
        ? Math.min(config?.rewardValuePaise ?? 8000, bill.totalPaise)
        : 0;
      await tx.billLineItem.create({
        data: {
          billId: parsed.data.billId,
          description: config?.rewardType === RewardType.FLAT_DISCOUNT
            ? `Stamp reward: flat discount`
            : "Stamp reward: free frame",
          amountPaise: -rewardAmount,
          isDiscount: true,
        },
      });
      if (bill) {
        await tx.bill.update({
          where: { id: bill.id },
          data: {
            discountPaise: bill.discountPaise + rewardAmount,
            totalPaise: Math.max(0, bill.totalPaise - rewardAmount),
          },
        });
      }
    }
    return { card: updated, config };
  }).catch((error) => {
    if (error instanceof Error && error.message === "NO_REWARD") return null;
    throw error;
  });
  if (!result) return NextResponse.json({ error: "No reward available" }, { status: 409 });
  await writeAuditLog({
    actorId: auth.user.id,
    action: "STAMP_REWARD_REDEEMED",
    sessionId: parsed.data.sessionId,
    after: { customerId, branchId, billId: parsed.data.billId ?? null, rewardType: result.config?.rewardType ?? "FREE_FRAME" },
  });
  return NextResponse.json(result);
}, [Role.STAFF, Role.SUPER_ADMIN, Role.CUSTOMER]);
