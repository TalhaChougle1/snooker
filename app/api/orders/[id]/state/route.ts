import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { Role } from "@prisma/client";
import prisma from "@/lib/db";
import { withAuth } from "@/lib/auth";
import { assertBranchAccess } from "@/lib/branches";
import { transitionFoodOrder } from "@/lib/food";

export const PATCH = withAuth(async (request, auth, params) => {
  const id = params?.id;
  if (!id) return NextResponse.json({ error: "Invalid id" }, { status: 400 });
  const order = await prisma.foodOrder.findUnique({ where: { id } });
  if (!order) return NextResponse.json({ error: "Order not found" }, { status: 404 });
  if (!(await assertBranchAccess(request, auth, order.branchId))) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const parsed = z.object({ state: z.enum(["PREPARING", "READY", "SERVED", "CANCELLED"]), reason: z.string().trim().max(300).optional() }).safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  try {
    const updated = await transitionFoodOrder(id, parsed.data.state, auth.user.id, parsed.data.reason);
    return NextResponse.json(updated);
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Transition failed" }, { status: 409 });
  }
}, [Role.SUPER_ADMIN, Role.STAFF, Role.KITCHEN]);
