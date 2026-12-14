import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { Role } from "@prisma/client";
import prisma from "@/lib/db";
import { withAuth } from "@/lib/auth";
import { scopedBranchWhere, assertBranchAccess } from "@/lib/branches";
import { writeAuditLog } from "@/lib/audit";
import { broadcastFoodOrder } from "@/lib/sse";

export const GET = withAuth(async (request, auth) => {
  const scope = scopedBranchWhere(request, auth);
  if (!scope) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const state = request.nextUrl.searchParams.get("state");
  const orders = await prisma.foodOrder.findMany({
    where: { ...scope, ...(state ? { state: state as never } : {}) },
    include: { lines: true, kots: true, session: { include: { table: true } } },
    orderBy: { createdAt: "desc" },
  });
  return NextResponse.json(orders);
}, [Role.SUPER_ADMIN, Role.STAFF, Role.KITCHEN]);

export const POST = withAuth(async (request, auth) => {
  const parsed = z.object({
    branchId: z.string(),
    sessionId: z.string().optional(),
    tableId: z.string().optional(),
    billId: z.string().optional(),
    customerName: z.string().trim().max(80).optional(),
    note: z.string().trim().max(500).optional(),
    source: z.enum(["COUNTER", "STAFF", "QR"]).default("COUNTER"),
    items: z.array(z.object({ menuItemId: z.string(), quantity: z.number().int().positive().max(20) })).min(1).max(30),
  }).safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  if (!(await assertBranchAccess(request, auth, parsed.data.branchId))) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const result = await prisma.$transaction(async (tx) => {
    const menuItems = await tx.menuItem.findMany({ where: { id: { in: parsed.data.items.map(i => i.menuItemId) }, branchId: parsed.data.branchId, isAvailable: true } });
    if (menuItems.length !== parsed.data.items.length) throw new Error("One or more menu items are unavailable");
    if (parsed.data.tableId) {
      const table = await tx.table.findUnique({ where: { id: parsed.data.tableId } });
      if (!table || table.branchId !== parsed.data.branchId) throw new Error("Invalid table");
      if (menuItems.some(i => i.vipOnly) && table.type !== "VIP") throw new Error("VIP-only item");
    }

    const order = await tx.foodOrder.create({
      data: {
        branchId: parsed.data.branchId,
        sessionId: parsed.data.sessionId ?? null,
        tableId: parsed.data.tableId ?? null,
        billId: parsed.data.billId ?? null,
        source: parsed.data.source,
        customerName: parsed.data.customerName ?? null,
        note: parsed.data.note ?? null,
        createdBy: auth.user.id,
        lines: {
          create: parsed.data.items.map(input => {
            const item = menuItems.find(m => m.id === input.menuItemId)!;
            return { menuItemId: item.id, nameSnapshot: item.name, quantity: input.quantity, unitPricePaise: item.pricePaise, lineTotalPaise: item.pricePaise * input.quantity };
          }),
        },
      },
      include: { lines: true },
    });
    const kotNumber = `K-${Date.now().toString().slice(-8)}`;
    await tx.kot.create({ data: { branchId: parsed.data.branchId, orderId: order.id, kotNumber } });
    await writeAuditLog({ tx, actorId: auth.user.id, action: "FOOD_ORDER_CREATED", after: { orderId: order.id, branchId: parsed.data.branchId, source: parsed.data.source } });
    broadcastFoodOrder({ orderId: order.id, state: order.state }, parsed.data.branchId);
    return order;
  });
  return NextResponse.json(result, { status: 201 });
}, [Role.SUPER_ADMIN, Role.STAFF, Role.KITCHEN]);
