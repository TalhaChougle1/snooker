import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import argon2 from "argon2";
import { Role } from "@prisma/client";
import prisma from "@/lib/db";
import { createSession, setSessionCookie, invalidateSession, withAuth, clearSessionCookie } from "@/lib/auth";
import { writeAuditLog } from "@/lib/audit";

const schema = z.object({ email: z.string().email(), password: z.string().min(1) });

export const POST = withAuth(async (request, auth) => {
  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid body" }, { status: 400 }); }

  const parsed = schema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Invalid credentials" }, { status: 401 });

  const { email, password } = parsed.data;
  const user = await prisma.user.findUnique({ where: { email } });
  if (!user || user.role === Role.CUSTOMER) return NextResponse.json({ error: "Invalid credentials" }, { status: 401 });

  let valid = false;
  try { valid = await argon2.verify(user.passwordHash, password); } catch { /* */ }
  if (!valid) return NextResponse.json({ error: "Invalid credentials" }, { status: 401 });

  // Log out previous staff
  await writeAuditLog({ actorId: auth.user.id, action: "LOGOUT", after: { reason: "staff_switch" } });
  await invalidateSession(auth.token);

  // Log in new staff
  const ip = request.headers.get("x-forwarded-for") ?? "unknown";
  const ua = request.headers.get("user-agent") ?? undefined;
  const token = await createSession(user.id, ip, ua);
  await writeAuditLog({ actorId: user.id, action: "STAFF_SWITCH", ipAddress: ip, userAgent: ua });

  const response = NextResponse.json({ role: user.role, name: user.name, id: user.id });
  setSessionCookie(response, token);
  return response;
}, [Role.STAFF, Role.SUPER_ADMIN]);
