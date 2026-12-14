import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { Role } from "@prisma/client";
import argon2 from "argon2";
import prisma from "@/lib/db";
import { withAuth } from "@/lib/auth";
import { issueCredit, CreditLimitExceededError, CreditLockedError } from "@/lib/credit";
import { writeAuditLog } from "@/lib/audit";
import { createAlert } from "@/lib/alerts";
import { broadcastAlert } from "@/lib/sse";

const schema = z.object({
  customerId: z.string(),
  amountPaise: z.number().int().positive(),
  reason: z.string().min(1),
  sessionId: z.string().optional(),
  creditPassword: z.string().min(1),
  phone: z.string().default(""),
});

export const POST = withAuth(async (request, auth) => {
  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid body" }, { status: 400 }); }

  const parsed = schema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });

  const { customerId, amountPaise, reason, sessionId, creditPassword, phone } = parsed.data;

  // Load staff with credit lock state
  const staff = await prisma.user.findUnique({ where: { id: auth.user.id } });
  if (!staff) return NextResponse.json({ error: "Staff not found" }, { status: 404 });
  if (!staff.creditPasswordHash) return NextResponse.json({ error: "No credit password set" }, { status: 403 });

  // Check lockout
  if (staff.creditLockedUntil && staff.creditLockedUntil > new Date()) {
    return NextResponse.json(
      { error: `Credit locked until ${staff.creditLockedUntil.toISOString()}` },
      { status: 423 }
    );
  }

  // Verify credit password
  let valid = false;
  try { valid = await argon2.verify(staff.creditPasswordHash, creditPassword); } catch { /* */ }

  if (!valid) {
    // Increment wrong attempts
    const newAttempts = (staff.wrongCreditAttempts ?? 0) + 1;
    if (newAttempts >= 3) {
      const lockedUntil = new Date(Date.now() + 15 * 60 * 1000);
      await prisma.user.update({
        where: { id: staff.id },
        data: { wrongCreditAttempts: 0, creditLockedUntil: lockedUntil },
      });
      await writeAuditLog({ actorId: auth.user.id, action: "CREDIT_LOCKED" });
      await createAlert("WRONG_CREDIT_PASSWORD", `Staff ${staff.name} credit locked after 3 wrong attempts`, staff.id, staff.id);
    } else {
      await prisma.user.update({ where: { id: staff.id }, data: { wrongCreditAttempts: newAttempts } });
    }
    await writeAuditLog({ actorId: auth.user.id, action: "WRONG_CREDIT_PASSWORD" });
    return NextResponse.json({ error: "Invalid credit password" }, { status: 403 });
  }

  // Reset wrong attempts on success
  await prisma.user.update({ where: { id: staff.id }, data: { wrongCreditAttempts: 0 } });

  // Get customer phone if not provided
  const customer = await prisma.user.findUnique({ where: { id: customerId } });
  const customerPhone = phone || customer?.phone || "";

  try {
    const result = await issueCredit({ customerId, staffId: auth.user.id, amountPaise, reason, sessionId, phone: customerPhone });
    return NextResponse.json(result, { status: 201 });
  } catch (err) {
    if (err instanceof CreditLimitExceededError) {
      return NextResponse.json({ error: err.message }, { status: 422 });
    }
    throw err;
  }
}, [Role.STAFF, Role.SUPER_ADMIN]);
