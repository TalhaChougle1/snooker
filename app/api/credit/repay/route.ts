import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { Role } from "@prisma/client";
import { withAuth } from "@/lib/auth";
import { recordRepayment } from "@/lib/credit";
import prisma from "@/lib/db";

const schema = z.object({
  customerId: z.string(),
  amountPaise: z.number().int().positive(),
  reason: z.string().min(1),
  sessionId: z.string().optional(),
  phone: z.string().default(""),
});

export const POST = withAuth(async (request, auth) => {
  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid body" }, { status: 400 }); }

  const parsed = schema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });

  const { customerId, amountPaise, reason, sessionId, phone } = parsed.data;
  const customer = await prisma.user.findUnique({ where: { id: customerId } });
  const customerPhone = phone || customer?.phone || "";

  const result = await recordRepayment({ customerId, staffId: auth.user.id, amountPaise, reason, sessionId, phone: customerPhone });
  return NextResponse.json(result, { status: 201 });
}, [Role.STAFF, Role.SUPER_ADMIN]);
