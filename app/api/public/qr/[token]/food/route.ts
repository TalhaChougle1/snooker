import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import prisma from "@/lib/db";
import { resolvePublicTable } from "@/lib/public-qr";
import { checkPublicQrRateLimit } from "@/lib/qr";
import { QrActionType } from "@prisma/client";

const schema = z.object({
  items: z.array(z.object({
    menuItemId: z.string().optional(),
    name: z.string().trim().min(1).max(80).optional(),
    quantity: z.number().int().positive().max(20),
  }).refine(i => i.menuItemId || i.name, { message: "menuItemId or name required" })).min(1).max(20),
  note: z.string().trim().max(200).optional(),
});

export async function POST(request: NextRequest, context: { params: Promise<{ token: string }> }) {
  const { token } = await context.params;
  const ip = request.headers.get("x-forwarded-for") ?? "public";
  if (!checkPublicQrRateLimit(`qr-food:${ip}`, 10, 60_000)) return NextResponse.json({ error: "Too many requests" }, { status: 429 });
  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid body" }, { status: 400 }); }
  const parsed = schema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  const record = await resolvePublicTable(token);
  if (!record) return NextResponse.json({ error: "Invalid or revoked QR" }, { status: 404 });
  const active = await prisma.tableSession.findFirst({
    where: { tableId: record.tableId, endedAt: null, isVoided: false },
  });
  if (!active) return NextResponse.json({ error: "Food requests require an active session" }, { status: 409 });
  const order = await prisma.$transaction(async (tx) => {
    const resolved = [];
    for (const input of parsed.data.items) {
      const item = input.menuItemId
        ? await tx.menuItem.findFirst({ where: { id: input.menuItemId, branchId: record.branchId, isAvailable: true } })
        : await tx.menuItem.findFirst({ where: { branchId: record.branchId, name: input.name, isAvailable: true } });
      if (!item) throw new Error("Menu item unavailable");
      resolved.push({ item, quantity: input.quantity });
    }
    if (resolved.some(r => r.item.vipOnly)) {
      const table = await tx.table.findUnique({ where: { id: record.tableId } });
      if (table?.type !== "VIP") throw new Error("VIP-only item");
    }
    const created = await tx.foodOrder.create({
      data: {
        branchId: record.branchId,
        sessionId: active.id,
        tableId: record.tableId,
        source: "QR",
        note: parsed.data.note ?? null,
        createdBy: active.staffId,
        lines: { create: resolved.map(({ item, quantity }) => ({
          menuItemId: item.id,
          nameSnapshot: item.name,
          quantity,
          unitPricePaise: item.pricePaise,
          lineTotalPaise: item.pricePaise * quantity,
        })) },
      },
      include: { lines: true },
    });
    await tx.kot.create({ data: { branchId: record.branchId, orderId: created.id, kotNumber: `K-${Date.now().toString().slice(-8)}` } });
    await tx.qrActionAudit.create({ data: { branchId: record.branchId, tableId: record.tableId, action: QrActionType.FOOD, ipAddress: ip, details: JSON.stringify({ orderId: created.id, status: "NEW" }) } });
    return created;
  }).catch(error => null);
  if (!order) return NextResponse.json({ error: "Menu item unavailable or VIP-only" }, { status: 409 });
  const { broadcastFoodOrder } = await import("@/lib/sse");
  broadcastFoodOrder({ orderId: order.id, state: order.state }, record.branchId);
  return NextResponse.json({ id: order.id, status: "NEW" }, { status: 202 });
}
