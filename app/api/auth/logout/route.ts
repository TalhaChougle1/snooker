import { NextRequest, NextResponse } from "next/server";
import { getSessionFromRequest, invalidateSession, clearSessionCookie } from "@/lib/auth";
import { writeAuditLog } from "@/lib/audit";

export async function POST(request: NextRequest) {
  const auth = await getSessionFromRequest(request);
  if (auth) {
    await writeAuditLog({ actorId: auth.user.id, action: "LOGOUT" });
    await invalidateSession(auth.token);
  }
  const response = NextResponse.json({ ok: true });
  clearSessionCookie(response);
  return response;
}
