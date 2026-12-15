import { NextRequest, NextResponse } from "next/server";
import { Role } from "@prisma/client";
import prisma from "@/lib/db";
import { withAuth } from "@/lib/auth";
import { getCustomerBalance } from "@/lib/credit";
import { z } from "zod";
import { writeAuditLog } from "@/lib/audit";
import { computeTimerState } from "@/lib/timer";

export const GET = withAuth(async (request, auth, params) => {
  const id = params?.id;
  if (!id) return NextResponse.json({ error: "Missing id" }, { status: 400 });

  // Customers can only see their own data
  if (auth.user.role === Role.CUSTOMER && auth.user.id !== id) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const customer = await prisma.user.findUnique({
    where: { id, role: auth.user.role === Role.CUSTOMER ? "CUSTOMER" : undefined },
    select: { id: true, name: true, email: true, phone: true, membership: true, noDiscount: true, createdAt: true,
      tagsJson: true, notes: true, lastVisitAt: true, totalVisits: true, totalSpendPaise: true },
  });
  if (!customer) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const creditBalancePaise = await getCustomerBalance(id);
  const sessions = await prisma.tableSession.findMany({
    where: { customerId: id, ...(auth.user.role === Role.STAFF ? { branchId: auth.user.branchId } : {}) },
    include: { table: true, bill: true, rateSnapshot: true },
    orderBy: { createdAt: "desc" },
    take: 20,
  });
  let tags: string[] = [];
  try { tags = JSON.parse(customer.tagsJson); } catch { tags = []; }
  return NextResponse.json({
    ...customer,
    tags,
    creditBalancePaise,
    hasDues: creditBalancePaise > 0,
    activeSessions: sessions
      .filter((session) => !session.endedAt && !session.isVoided)
      .map((session) => {
        const timerState = computeTimerState(session, new Date());
        return {
          id: session.id,
          tableName: session.table.name,
          billingMode: session.billingMode,
          frameCount: session.frameCount,
          startedAt: session.startedAt,
          timerState,
        };
      }),
    visitHistory: sessions.map((session) => ({
      id: session.id,
      tableName: session.table.name,
      startedAt: session.startedAt,
      endedAt: session.endedAt,
      spendPaise: session.bill?.totalPaise ?? 0,
      status: session.endedAt ? "COMPLETED" : "ACTIVE",
    })),
  });
}, [Role.STAFF, Role.SUPER_ADMIN, Role.CUSTOMER]);

const profileSchema = z.object({
  tags: z.array(z.string().min(1)).optional(),
  notes: z.string().max(5000).nullable().optional(),
  phone: z.string().max(20).nullable().optional(),
});

export const PATCH = withAuth(async (request, auth, params) => {
  const id = params?.id;
  if (!id) return NextResponse.json({ error: "Missing id" }, { status: 400 });
  if (auth.user.role === Role.CUSTOMER && auth.user.id !== id) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid body" }, { status: 400 }); }
  const parsed = profileSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  const data = parsed.data;
  const updated = await prisma.user.update({
    where: { id },
    data: {
      ...(data.tags ? { tagsJson: JSON.stringify(data.tags) } : {}),
      ...(data.notes !== undefined ? { notes: data.notes } : {}),
      ...(data.phone !== undefined ? { phone: data.phone } : {}),
    },
  });
  await writeAuditLog({
    actorId: auth.user.id,
    action: "CUSTOMER_PROFILE_UPDATED",
    after: { customerId: id, tags: data.tags, notes: data.notes, phone: data.phone },
  });
  return NextResponse.json({ id: updated.id, name: updated.name });
}, [Role.STAFF, Role.SUPER_ADMIN, Role.CUSTOMER]);
