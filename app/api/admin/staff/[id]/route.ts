import { NextResponse } from "next/server";
import { z } from "zod";
import { Role } from "@prisma/client";
import argon2 from "argon2";
import prisma from "@/lib/db";
import { withAuth } from "@/lib/auth";
import { writeAuditLog } from "@/lib/audit";

const schema = z.object({
  role: z.enum(["STAFF", "KITCHEN"]).optional(),
  branchId: z.string().min(1).optional(),
  baseSalaryPaise: z.number().int().min(0).optional(),
  disabled: z.boolean().optional(),
  pin: z.string().min(4).optional(),
});

export const PATCH = withAuth(async (request, auth, params) => {
  const id = params?.id;
  if (!id) return NextResponse.json({ error: "Missing staff id" }, { status: 400 });
  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid body" }, { status: 400 }); }
  const parsed = schema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Invalid staff update" }, { status: 400 });

  const target = await prisma.user.findUnique({ where: { id }, include: { staffProfile: true } });
  if (!target || (target.role !== Role.STAFF && target.role !== Role.KITCHEN)) {
    return NextResponse.json({ error: "Staff member not found" }, { status: 404 });
  }

  const role = parsed.data.role === "KITCHEN" ? Role.KITCHEN : parsed.data.role === "STAFF" ? Role.STAFF : target.role;
  const branchId = parsed.data.branchId ?? target.branchId ?? "branch-bhayandar";
  const pinHash = parsed.data.pin ? await argon2.hash(parsed.data.pin) : undefined;

  const before = { role: target.role, branchId: target.branchId, baseSalaryPaise: target.staffProfile?.baseSalaryPaise ?? 0, disabled: Boolean(target.disabledAt) };
  await prisma.$transaction(async (tx) => {
    await tx.user.update({
      where: { id },
      data: {
        role,
        branchId,
        disabledAt: parsed.data.disabled === true ? new Date() : parsed.data.disabled === false ? null : undefined,
      },
    });
    await tx.staffProfile.upsert({
      where: { userId: id },
      update: {
        role,
        branchId,
        baseSalaryPaise: parsed.data.baseSalaryPaise ?? target.staffProfile?.baseSalaryPaise ?? 0,
        pinHash,
      },
      create: {
        userId: id,
        role,
        branchId,
        baseSalaryPaise: parsed.data.baseSalaryPaise ?? 0,
        pinHash,
      },
    });
  });

  await writeAuditLog({
    actorId: auth.user.id,
    branchId,
    action: parsed.data.disabled !== undefined ? "STAFF_DISABLED" : "STAFF_ROLE_CHANGED",
    before,
    after: { role, branchId, baseSalaryPaise: parsed.data.baseSalaryPaise, disabled: parsed.data.disabled },
  });
  return NextResponse.json({ ok: true });
}, [Role.SUPER_ADMIN]);
