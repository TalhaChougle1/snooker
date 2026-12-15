import { cookies } from "next/headers";
import { NextRequest, NextResponse } from "next/server";
import { Role } from "@prisma/client";
import prisma from "./db";
import { writeAuditLog } from "./audit";

const COOKIE_NAME = "ace_session";
const SESSION_EXPIRES_HOURS = 8;
const IDLE_MINUTES_STAFF = parseInt(process.env.SESSION_IDLE_MINUTES_STAFF ?? "30", 10);
const IDLE_HOURS_CUSTOMER = parseInt(process.env.SESSION_IDLE_HOURS_CUSTOMER ?? "24", 10);

export type SessionUser = {
  id: string;
  email: string;
  name: string;
  role: Role;
  branchId: string | null;
};

export type AuthContext = {
  user: SessionUser;
  sessionId: string;
  token: string;
};

function idleThresholdMs(role: Role): number {
  if (role === Role.CUSTOMER) return IDLE_HOURS_CUSTOMER * 60 * 60 * 1000;
  return IDLE_MINUTES_STAFF * 60 * 1000;
}

export async function createSession(
  userId: string,
  ipAddress?: string,
  userAgent?: string
): Promise<string> {
  const { createId } = await import("@paralleldrive/cuid2");
  const token = createId();
  const now = new Date();
  const expiresAt = new Date(now.getTime() + SESSION_EXPIRES_HOURS * 60 * 60 * 1000);
  await prisma.appSession.create({
    data: { token, userId, createdAt: now, lastActiveAt: now, expiresAt, ipAddress, userAgent },
  });
  return token;
}

export async function getSessionFromToken(token: string): Promise<AuthContext | null> {
  const session = await prisma.appSession.findUnique({
    where: { token },
    include: { user: true },
  });
  if (!session) return null;
  if (session.user.disabledAt) return null;

  const now = new Date();
  if (session.expiresAt < now) {
    await invalidateSession(token);
    return null;
  }

  // Idle check
  const idleMs = now.getTime() - session.lastActiveAt.getTime();
  if (idleMs > idleThresholdMs(session.user.role)) {
    await invalidateSession(token);
    await writeAuditLog({ actorId: session.userId, action: "LOGOUT_IDLE", ipAddress: session.ipAddress ?? undefined });
    return null;
  }

  // Update lastActiveAt
  await prisma.appSession.update({ where: { token }, data: { lastActiveAt: now } });

  return {
    user: {
      id: session.user.id,
      email: session.user.email,
      name: session.user.name,
      role: session.user.role,
      branchId: session.user.branchId,
    },
    sessionId: session.id,
    token,
  };
}

export async function getSessionFromRequest(request: NextRequest): Promise<AuthContext | null> {
  const token = request.cookies.get(COOKIE_NAME)?.value;
  if (!token) return null;
  return getSessionFromToken(token);
}

export async function invalidateSession(token: string): Promise<void> {
  await prisma.appSession.deleteMany({ where: { token } });
}

export function setSessionCookie(response: NextResponse, token: string): void {
  response.cookies.set(COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    // lax (not strict) so the cookie is sent on cross-origin navigations triggered
    // by the client after the login fetch response — prevents the "click twice" bug
    // where strict causes the destination server-component to miss the cookie.
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_EXPIRES_HOURS * 60 * 60,
  });
}

export function clearSessionCookie(response: NextResponse): void {
  response.cookies.set(COOKIE_NAME, "", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
}

type Handler = (
  request: NextRequest,
  ctx: AuthContext,
  params?: Record<string, string>
) => Promise<NextResponse>;

export function withAuth(handler: Handler, requiredRoles: Role[]) {
  return async (request: NextRequest, context: { params: Promise<unknown> }) => {
    const auth = await getSessionFromRequest(request);
    if (!auth) {
      return NextResponse.json({ error: "Unauthorised" }, { status: 401 });
    }
    if (!requiredRoles.includes(auth.user.role)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    const rawParams = context?.params ? await context.params : undefined;
    const resolvedParams = (rawParams ?? undefined) as Record<string, string> | undefined;
    return handler(request, auth, resolvedParams);
  };
}

// In-memory rate limiter for login attempts
const loginAttempts = new Map<string, { count: number; windowStart: number }>();

export function checkLoginRateLimit(ip: string): boolean {
  const now = Date.now();
  const windowMs = 15 * 60 * 1000;
  const maxAttempts = 5;

  const record = loginAttempts.get(ip);
  if (!record || now - record.windowStart > windowMs) {
    loginAttempts.set(ip, { count: 1, windowStart: now });
    return true;
  }
  if (record.count >= maxAttempts) return false;
  record.count++;
  return true;
}

export function resetLoginRateLimit(ip: string): void {
  loginAttempts.delete(ip);
}
