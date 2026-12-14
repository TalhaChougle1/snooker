import { NextResponse } from "next/server";
import { z } from "zod";
import { Role } from "@prisma/client";
import argon2 from "argon2";
import prisma from "@/lib/db";
import { withAuth } from "@/lib/auth";
import { writeAuditLog } from "@/lib/audit";

export const GET = withAuth(async () => {
  const staff = await prisma.user.findMany({
    where: { role: { in: [Role.STAFF, Role.KITCHEN] } },
    select: {
      id: true,
      name: true,
      email: true,
      phone: true,
      role: true,
      branchId: true,
      disabledAt: true,
      wrongCreditAttempts: true,
      creditLockedUntil: true,
      createdAt: true,
      staffProfile: { select: { branchId: true, role: true, baseSalaryPaise: true, pinHash: true } },
      branch: { select: { id: true, name: true } },
      _count: { select: { staffTableSessions: true, creditEntriesIssued: true } },
    },
    orderBy: { name: "asc" },
  });
  return NextResponse.json(staff);
}, [Role.SUPER_ADMIN]);

const createSchema = z.object({
  name: z.string().min(2),
  email: z.string().email(),
  phone: z.string().optional(),
  password: z.string().min(6),
  creditPassword: z.string().min(6).optional(),
  role: z.enum(["STAFF", "KITCHEN"]).default("STAFF"),
  branchId: z.string().min(1),
  baseSalaryPaise: z.number().int().min(0).default(0),
  pin: z.string().optional(),
});

export const POST = withAuth(async (request, auth) => {
  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid body" }, { status: 400 }); }
  const parsed = createSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Please fill all required fields (passwords min 6 chars)." }, { status: 400 });

  const { name, email, phone, password, creditPassword, role, branchId, baseSalaryPaise, pin } = parsed.data;
  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) return NextResponse.json({ error: "Email already in use" }, { status: 409 });

  const [passwordHash, creditPasswordHash, pinHash] = await Promise.all([
    argon2.hash(password),
    creditPassword ? argon2.hash(creditPassword) : Promise.resolve(null),
    pin ? argon2.hash(pin) : Promise.resolve(null),
  ]);

  const user = await prisma.user.create({
    data: {
      name, email, phone: phone || null,
      role: role === "KITCHEN" ? Role.KITCHEN : Role.STAFF,
      branchId,
      passwordHash,
      creditPasswordHash,
      staffProfile: {
        create: { branchId, role: role === "KITCHEN" ? Role.KITCHEN : Role.STAFF, baseSalaryPaise, pinHash },
      },
    },
    select: { id: true, name: true, email: true, phone: true, role: true, branchId: true, disabledAt: true, wrongCreditAttempts: true, creditLockedUntil: true, createdAt: true },
  });

  await writeAuditLog({
    actorId: auth.user.id,
    action: "STAFF_CREATED",
    after: { staffId: user.id, name: user.name, email: user.email },
  });

  return NextResponse.json(user, { status: 201 });
}, [Role.SUPER_ADMIN]);
