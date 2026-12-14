import { NextResponse } from "next/server";
import { z } from "zod";
import { Role } from "@prisma/client";
import prisma from "@/lib/db";
import { withAuth } from "@/lib/auth";
import { assertBranchAccess } from "@/lib/branches";

export const PATCH = withAuth(async (request, auth, params) => {
  const item = await prisma.stockItem.findUnique({ where: { id: params?.id } });
  if (!item) return NextResponse.json({ error: "Stock item not found" }, { status: 404 });
  if (!(await assertBranchAccess(request, auth, item.branchId))) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const parsed = z.object({
    name: z.string().trim().min(1).max(80).optional(),
    unit: z.string().trim().min(1).max(20).optional(),
    reorderLevel: z.number().int().nonnegative().optional(),
    supplierId: z.string().nullable().optional(),
    costPaise: z.number().int().nonnegative().optional(),
  }).safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  if (auth.user.role !== Role.SUPER_ADMIN && (parsed.data.costPaise !== undefined)) {
    return NextResponse.json({ error: "Only Super Admin may edit cost price" }, { status: 403 });
  }
  const updated = await prisma.stockItem.update({
    where: { id: item.id },
    data: parsed.data,
  });
  await prisma.auditLog.create({ data: { branchId: item.branchId, actorId: auth.user.id, action: "STOCK_ITEM_CHANGED", before: JSON.stringify({ name: item.name, unit: item.unit, reorderLevel: item.reorderLevel, supplierId: item.supplierId, costPaise: item.costPaise }), after: JSON.stringify(parsed.data) } });
  return NextResponse.json(updated);
}, [Role.SUPER_ADMIN, Role.STAFF]);
