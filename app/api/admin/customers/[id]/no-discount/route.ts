import { NextResponse } from "next/server";
import { z } from "zod";
import { Role } from "@prisma/client";
import prisma from "@/lib/db";
import { withAuth } from "@/lib/auth";
import { writeAuditLog } from "@/lib/audit";

const schema = z.object({ noDiscount: z.boolean() });

export const PATCH = withAuth(async (request, auth, params) => {
  const id = params?.id;
  if (!id) return NextResponse.json({ error: "Missing customer id" }, { status: 400 });

  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid body" }, { status: 400 }); }
  const parsed = schema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Invalid payload" }, { status: 400 });

  const user = await prisma.user.findUnique({ where: { id } });
  if (!user) return NextResponse.json({ error: "Customer not found" }, { status: 404 });

  const updated = await prisma.user.update({
    where: { id },
    data: { noDiscount: parsed.data.noDiscount },
    select: { id: true, name: true, noDiscount: true },
  });

  await writeAuditLog({
    actorId: auth.user.id,
    action: "NO_DISCOUNT_SET",
    before: { noDiscount: user.noDiscount },
    after: { customerId: id, customerName: user.name, noDiscount: parsed.data.noDiscount },
  });

  return NextResponse.json(updated);
}, [Role.SUPER_ADMIN]);
