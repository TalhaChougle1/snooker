import { NextRequest, NextResponse } from "next/server";
import { Role } from "@prisma/client";
import prisma from "@/lib/db";
import { withAuth } from "@/lib/auth";
import { writeAuditLog } from "@/lib/audit";
import { broadcastTableUpdate } from "@/lib/sse";

export const PATCH = withAuth(async (request, auth, params) => {
  const id = params?.id;
  if (!id) return NextResponse.json({ error: "Missing session id" }, { status: 400 });

  const session = await prisma.tableSession.findUnique({ where: { id } });
  if (!session) return NextResponse.json({ error: "Session not found" }, { status: 404 });
  if (session.endedAt) return NextResponse.json({ error: "Session already ended" }, { status: 409 });
  if (session.pausedAt) return NextResponse.json({ error: "Session already paused" }, { status: 409 });

  const now = new Date();
  await prisma.tableSession.update({ where: { id }, data: { pausedAt: now } });
  await prisma.table.update({ where: { id: session.tableId }, data: { status: "PAUSED" } });
  broadcastTableUpdate({ tableId: session.tableId, status: "PAUSED" }, session.tableId);

  await writeAuditLog({ actorId: auth.user.id, action: "SESSION_PAUSE", sessionId: id });
  return NextResponse.json({ ok: true });
}, [Role.STAFF, Role.SUPER_ADMIN]);
