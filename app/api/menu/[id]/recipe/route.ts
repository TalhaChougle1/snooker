import { NextResponse } from "next/server";
import { z } from "zod";
import { Role } from "@prisma/client";
import prisma from "@/lib/db";
import { withAuth } from "@/lib/auth";
import { assertBranchAccess } from "@/lib/branches";

export const PUT = withAuth(async (request, auth, params) => {
  const id = params?.id;
  if (!id) return NextResponse.json({ error: "Invalid id" }, { status: 400 });
  const item = await prisma.menuItem.findUnique({ where: { id } });
  if (!item) return NextResponse.json({ error: "Menu item not found" }, { status: 404 });
  if (!(await assertBranchAccess(request, auth, item.branchId))) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const parsed = z.object({ ingredients: z.array(z.object({ stockItemId: z.string(), quantityBase: z.number().int().positive() })).max(50) }).safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  await prisma.$transaction(async tx => {
    await tx.menuItemStockRecipe.deleteMany({ where: { menuItemId: id } });
    await tx.menuItemStockRecipe.createMany({ data: parsed.data.ingredients.map(i => ({ menuItemId: id, ...i })) });
  });
  return NextResponse.json({ ok: true });
}, [Role.SUPER_ADMIN]);
