import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import argon2 from "argon2";
import prisma from "@/lib/db";
import { createSession, setSessionCookie, checkLoginRateLimit, resetLoginRateLimit } from "@/lib/auth";
import { writeAuditLog } from "@/lib/audit";

const schema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

export async function POST(request: NextRequest) {
  const ip = request.headers.get("x-forwarded-for") ?? request.headers.get("x-real-ip") ?? "unknown";
  const ua = request.headers.get("user-agent") ?? undefined;

  if (!checkLoginRateLimit(ip)) {
    return NextResponse.json({ error: "Too many attempts. Try again in 15 minutes." }, { status: 429 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
  }

  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid credentials" }, { status: 401 });
  }

  const { email, password } = parsed.data;
  const user = await prisma.user.findUnique({ where: { email } });

  if (!user) {
    await writeAuditLog({ actorId: "unknown", action: "LOGIN_FAILED", ipAddress: ip, userAgent: ua, after: { email } });
    return NextResponse.json({ error: "Invalid credentials" }, { status: 401 });
  }

  let valid = false;
  try {
    valid = await argon2.verify(user.passwordHash, password);
  } catch {
    return NextResponse.json({ error: "Invalid credentials" }, { status: 401 });
  }

  if (!valid) {
    await writeAuditLog({ actorId: user.id, action: "LOGIN_FAILED", ipAddress: ip, userAgent: ua });
    return NextResponse.json({ error: "Invalid credentials" }, { status: 401 });
  }

  resetLoginRateLimit(ip);
  const token = await createSession(user.id, ip, ua);
  await writeAuditLog({ actorId: user.id, action: "LOGIN", ipAddress: ip, userAgent: ua });

  const response = NextResponse.json({ role: user.role, name: user.name, id: user.id, branchId: user.branchId });
  setSessionCookie(response, token);

  // Default branch scope to Bhayandar for everyone (admin can override via top-bar selector)
  const defaultBranch = user.branchId ?? "branch-bhayandar";
  response.cookies.set("ace_branch", defaultBranch, {
    httpOnly: false, // readable by JS so top-bar can show selection
    sameSite: "strict",
    path: "/",
    maxAge: 8 * 60 * 60,
  });

  return response;
}
