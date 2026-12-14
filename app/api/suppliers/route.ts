import { NextResponse } from "next/server";
import { z } from "zod";
import { Role } from "@prisma/client";
import prisma from "@/lib/db";
import { withAuth } from "@/lib/auth";
import { scopedBranchWhere, assertBranchAccess } from "@/lib/branches";

export const GET = withAuth(async (request, auth) => {
  const scope = scopedBranchWhere(request, auth);
  if (!scope) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  return NextResponse.json(await prisma.supplier.findMany({ where: scope, orderBy: { name: "asc" } }));
}, [Role.SUPER_ADMIN, Role.STAFF]);

export const POST = withAuth(async (request, auth) => {
  const parsed = z.object({ branchId: z.string(), name: z.string().trim().min(1).max(80), phone: z.string().trim().max(30).optional(), email: z.string().email().optional(), address: z.string().trim().max(200).optional() }).safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  if (!(await assertBranchAccess(request, auth, parsed.data.branchId))) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const supplier = await prisma.supplier.create({ data: parsed.data });
  return NextResponse.json(supplier, { status: 201 });
}, [Role.SUPER_ADMIN]);
