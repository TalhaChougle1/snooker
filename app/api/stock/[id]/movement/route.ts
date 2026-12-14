import { NextResponse } from "next/server";
import { z } from "zod";
import { Role } from "@prisma/client";
import prisma from "@/lib/db";
import { withAuth } from "@/lib/auth";
import { applyStockMovement } from "@/lib/stock";

export const POST = withAuth(async (request, auth, params) => {
  const item = await prisma.stockItem.findUnique({ where: { id: params?.id } });
  if (!item) return NextResponse.json({ error: "Stock item not found" }, { status: 404 });
  if (auth.user.role !== Role.SUPER_ADMIN && auth.user.branchId !== item.branchId) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const parsed = z.object({
    type: z.enum(["PURCHASE", "WASTAGE", "ADJUSTMENT"]),
    quantityBase: z.number().int(),
    reason: z.string().trim().min(1).max(300),
  }).safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  if (auth.user.role !== Role.SUPER_ADMIN && parsed.data.type === "ADJUSTMENT") {
    return NextResponse.json({ error: "Only Super Admin may perform manual adjustments" }, { status: 403 });
  }
  try {
    const result = await applyStockMovement({
      stockItemId: item.id,
      branchId: item.branchId,
      actorId: auth.user.id,
      type: parsed.data.type,
      quantityBase: parsed.data.quantityBase,
      reason: parsed.data.reason,
    });
    return NextResponse.json(result.movement, { status: 201 });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Movement failed" }, { status: 400 });
  }
}, [Role.SUPER_ADMIN, Role.STAFF]);
