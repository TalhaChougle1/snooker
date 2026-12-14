import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { Role } from "@prisma/client";
import prisma from "@/lib/db";
import { withAuth } from "@/lib/auth";
import { writeAuditLog } from "@/lib/audit";
import { createAlert } from "@/lib/alerts";
import { broadcastTableUpdate } from "@/lib/sse";

const schema = z.object({ reason: z.string().min(1) });

export const PATCH = withAuth(async (request, auth, params) => {
  const id = params?.id;
  if (!id) return NextResponse.json({ error: "Missing session id" }, { status: 400 });

  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid body" }, { status: 400 }); }
  const parsed = schema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });

  const session = await prisma.tableSession.findUnique({ where: { id } });
  if (!session) return NextResponse.json({ error: "Session not found" }, { status: 404 });
  if (session.isVoided) return NextResponse.json({ error: "Already voided" }, { status: 409 });

  const now = new Date();
  await prisma.tableSession.update({
    where: { id },
    data: { isVoided: true, voidedBy: auth.user.id, voidedAt: now, voidReason: parsed.data.reason, endedAt: now },
  });
  await prisma.table.update({ where: { id: session.tableId }, data: { status: "FREE" } });
  broadcastTableUpdate({ tableId: session.tableId, status: "FREE" }, session.tableId);

  await writeAuditLog({ actorId: auth.user.id, action: "SESSION_VOID", sessionId: id, after: { reason: parsed.data.reason } });
  await createAlert("VOIDED_SESSION", `Session ${id} voided by ${auth.user.name}: ${parsed.data.reason}`, id);

  return NextResponse.json({ ok: true });
}, [Role.SUPER_ADMIN]);
