import { NextResponse } from "next/server";
import { z } from "zod";
import { Role, MembershipTier } from "@prisma/client";
import prisma from "@/lib/db";
import { withAuth } from "@/lib/auth";
import { writeAuditLog } from "@/lib/audit";

const schema = z.object({
  tier: z.nativeEnum(MembershipTier),
});

export const POST = withAuth(async (request, auth, params) => {
  const customerId = params?.customerId;
  if (!customerId) return NextResponse.json({ error: "Missing customerId" }, { status: 400 });

  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid body" }, { status: 400 }); }
  const parsed = schema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Invalid tier" }, { status: 400 });

  const customer = await prisma.user.findUnique({ where: { id: customerId } });
  if (!customer || customer.role !== Role.CUSTOMER) {
    return NextResponse.json({ error: "Customer not found" }, { status: 404 });
  }

  const startDate = new Date();
  const endDate = new Date(startDate.getTime() + 30 * 86_400_000);

  const membership = await prisma.membership.upsert({
    where: { userId: customerId },
    update: {
      tier: parsed.data.tier,
      startDate,
      endDate,
      freePlayUsedMins: 0,
      guestPassesUsed: 0,
      lateCancellations: 0,
    },
    create: {
      userId: customerId,
      tier: parsed.data.tier,
      startDate,
      endDate,
    },
  });

  await writeAuditLog({
    actorId: auth.user.id,
    action: "MEMBERSHIP_ASSIGNED",
    after: { customerId, customerName: customer.name, tier: parsed.data.tier },
  });

  return NextResponse.json(membership);
}, [Role.STAFF, Role.SUPER_ADMIN]);
