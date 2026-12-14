import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { Role } from "@prisma/client";
import prisma from "@/lib/db";
import { withAuth } from "@/lib/auth";
import { scopedBranchWhere, assertBranchAccess } from "@/lib/branches";
import { writeAuditLog } from "@/lib/audit";

export const GET = withAuth(async (request, auth) => {
  const scope = scopedBranchWhere(request, auth);
  if (!scope) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const categories = await prisma.menuCategory.findMany({
    where: { ...scope, isActive: true },
    include: { items: { where: { isAvailable: true }, orderBy: { name: "asc" } } },
    orderBy: { sortOrder: "asc" },
  });
  return NextResponse.json(categories);
}, [Role.SUPER_ADMIN, Role.STAFF, Role.KITCHEN, Role.CUSTOMER]);

export const POST = withAuth(async (request, auth) => {
  const body = await request.json().catch(() => null);
  const parsed = z.object({
    branchId: z.string(),
    categoryId: z.string(),
    name: z.string().trim().min(1).max(80),
    description: z.string().trim().max(500).optional(),
    photoPath: z.string().max(500).optional(),
    pricePaise: z.number().int().positive(),
    isAvailable: z.boolean().default(true),
    vipOnly: z.boolean().default(false),
  }).safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  if (!(await assertBranchAccess(request, auth, parsed.data.branchId))) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const item = await prisma.menuItem.create({ data: parsed.data });
  await writeAuditLog({ actorId: auth.user.id, action: "MENU_ITEM_CHANGED", after: { menuItemId: item.id, ...parsed.data } });
  return NextResponse.json(item, { status: 201 });
}, [Role.SUPER_ADMIN]);
