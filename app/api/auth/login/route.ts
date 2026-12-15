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

// Role → redirect path, returned to the client for window.location.assign
const ROLE_HOME: Record<string, string> = {
  SUPER_ADMIN: "/admin",
  STAFF:       "/reception",
  KITCHEN:     "/kitchen",
  CUSTOMER:    "/portal",
};

export async function POST(request: NextRequest) {
  const ip = request.headers.get("x-forwarded-for") ?? request.headers.get("x-real-ip") ?? "unknown";
  const ua = request.headers.get("user-agent") ?? undefined;

  if (!checkLoginRateLimit(ip)) {
    return NextResponse.json({ error: "Too many attempts. Try again in 15 minutes." }, { status: 429 });
  }

  let body: unknown;
  try { body = await request.json(); }
  catch { return NextResponse.json({ error: "Invalid request body" }, { status: 400 }); }

  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid credentials" }, { status: 401 });
  }

  const { email, password } = parsed.data;
  const user = await prisma.user.findUnique({ where: { email } });

  if (!user) {
    // Fire-and-forget audit — don't block the response
    writeAuditLog({ actorId: "unknown", action: "LOGIN_FAILED", ipAddress: ip, userAgent: ua, after: { email } }).catch(() => {});
    return NextResponse.json({ error: "Invalid credentials" }, { status: 401 });
  }

  if (user.disabledAt) {
    return NextResponse.json({ error: "Account disabled. Contact management." }, { status: 403 });
  }

  let valid = false;
  try { valid = await argon2.verify(user.passwordHash, password); }
  catch { return NextResponse.json({ error: "Invalid credentials" }, { status: 401 }); }

  if (!valid) {
    writeAuditLog({ actorId: user.id, action: "LOGIN_FAILED", ipAddress: ip, userAgent: ua }).catch(() => {});
    return NextResponse.json({ error: "Invalid credentials" }, { status: 401 });
  }

  resetLoginRateLimit(ip);

  // Create session — MUST be committed before we respond
  const token = await createSession(user.id, ip, ua);

  // Fire-and-forget audit log — does not block the cookie from reaching the browser
  writeAuditLog({ actorId: user.id, action: "LOGIN", ipAddress: ip, userAgent: ua }).catch(() => {});

  const redirectTo = ROLE_HOME[user.role] ?? "/portal";

  const response = NextResponse.json({
    role: user.role,
    name: user.name,
    id: user.id,
    branchId: user.branchId,
    redirectTo,          // client uses window.location.assign(redirectTo)
  });

  setSessionCookie(response, token);

  // Branch scope cookie — lax so it arrives on the first navigation
  const defaultBranch = user.branchId ?? "branch-main";
  response.cookies.set("ace_branch", defaultBranch, {
    httpOnly: false,   // readable by JS (BranchSwitcher reads via document.cookie)
    sameSite: "lax",
    path: "/",
    maxAge: 8 * 60 * 60,
  });

  return response;
}
