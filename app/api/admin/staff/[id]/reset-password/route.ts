import { NextResponse } from "next/server";
import { z } from "zod";
import { Role } from "@prisma/client";
import argon2 from "argon2";
import prisma from "@/lib/db";
import { withAuth } from "@/lib/auth";
import { writeAuditLog } from "@/lib/audit";

const schema = z.object({
  newPassword: z.string().min(6),
  kind: z.enum(["login", "credit"]).default("login"),
  unlockCredit: z.boolean().optional(),
});

export const PATCH = withAuth(async (request, auth, params) => {
  const id = params?.id;
  if (!id) return NextResponse.json({ error: "Missing staff id" }, { status: 400 });

  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid body" }, { status: 400 }); }
  const parsed = schema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Password must be at least 6 characters." }, { status: 400 });

  const target = await prisma.user.findUnique({ where: { id } });
  if (!target || (target.role !== Role.STAFF && target.role !== Role.KITCHEN)) {
    return NextResponse.json({ error: "Staff member not found" }, { status: 404 });
  }

  const hash = await argon2.hash(parsed.data.newPassword);
  await prisma.user.update({
    where: { id },
    data: parsed.data.kind === "credit"
      ? { creditPasswordHash: hash, wrongCreditAttempts: 0, creditLockedUntil: null }
      : { passwordHash: hash },
  });

  await writeAuditLog({
    actorId: auth.user.id,
    action: "STAFF_PASSWORD_RESET",
    after: { staffId: id, name: target.name, kind: parsed.data.kind },
  });

  return NextResponse.json({ ok: true });
}, [Role.SUPER_ADMIN]);
