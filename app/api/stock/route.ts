import { NextResponse } from "next/server";
import { z } from "zod";
import { Role } from "@prisma/client";
import prisma from "@/lib/db";
import { withAuth } from "@/lib/auth";
import { scopedBranchWhere, assertBranchAccess } from "@/lib/branches";
import { calculateStockValuation, getLowStockItems } from "@/lib/stock";

export const GET = withAuth(async (request, auth) => {
  const scope = scopedBranchWhere(request, auth);
  if (!scope) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const items = await prisma.stockItem.findMany({
    where: scope,
    include: {
      supplier: true,
      movements: { take: 10, orderBy: { createdAt: "desc" } },
    },
    orderBy: { name: "asc" },
  });
  const report = new URL(request.url).searchParams.get("report");
  if (report === "valuation") {
    return NextResponse.json({ totalPaise: calculateStockValuation(items), itemCount: items.length });
  }
  if (report === "reorder") {
    return NextResponse.json(getLowStockItems(items));
  }
  return NextResponse.json(items);
}, [Role.SUPER_ADMIN, Role.STAFF]);

export const POST = withAuth(async (request, auth) => {
  const parsed = z.object({ branchId: z.string(), supplierId: z.string().nullable().optional(), name: z.string().trim().min(1).max(80), unit: z.string().trim().min(1).max(20), quantityBase: z.number().int().nonnegative().default(0), reorderLevel: z.number().int().nonnegative().default(0), costPaise: z.number().int().nonnegative().default(0) }).safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  if (!(await assertBranchAccess(request, auth, parsed.data.branchId))) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const item = await prisma.stockItem.create({ data: parsed.data });
  return NextResponse.json(item, { status: 201 });
}, [Role.SUPER_ADMIN]);
