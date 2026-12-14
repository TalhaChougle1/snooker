import { NextResponse } from "next/server";
import { z } from "zod";
import { Role } from "@prisma/client";
import prisma from "@/lib/db";
import { withAuth } from "@/lib/auth";
import { assertBranchAccess } from "@/lib/branches";

export const POST = withAuth(async (request, auth) => {
  const parsed = z.object({ branchId: z.string(), name: z.string().trim().min(1).max(60), sortOrder: z.number().int().default(0), isActive: z.boolean().default(true) }).safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  if (!(await assertBranchAccess(request, auth, parsed.data.branchId))) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const category = await prisma.menuCategory.create({ data: parsed.data });
  return NextResponse.json(category, { status: 201 });
}, [Role.SUPER_ADMIN]);
