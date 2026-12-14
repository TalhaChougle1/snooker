import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { Role } from "@prisma/client";
import prisma from "@/lib/db";
import { withAuth } from "@/lib/auth";
import { assertBranchAccess } from "@/lib/branches";

export const PATCH = withAuth(async (request, auth, params) => {
  const id = params?.id;
  if (!id) return NextResponse.json({ error: "Invalid id" }, { status: 400 });
  const item = await prisma.menuItem.findUnique({ where: { id } });
  if (!item) return NextResponse.json({ error: "Menu item not found" }, { status: 404 });
  if (!(await assertBranchAccess(request, auth, item.branchId))) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const parsed = z.object({
    name: z.string().trim().min(1).max(80).optional(),
    description: z.string().trim().max(500).optional(),
    photoPath: z.string().max(500).optional(),
    pricePaise: z.number().int().positive().optional(),
    isAvailable: z.boolean().optional(),
    vipOnly: z.boolean().optional(),
  }).safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  const updated = await prisma.menuItem.update({ where: { id }, data: parsed.data });
  return NextResponse.json(updated);
}, [Role.SUPER_ADMIN]);
