import { NextRequest, NextResponse } from "next/server";
import { Role } from "@prisma/client";
import prisma from "@/lib/db";
import { withAuth } from "@/lib/auth";
import { writeAuditLog } from "@/lib/audit";

export const PATCH = withAuth(async (request, auth, params) => {
  const id = params?.id;
  if (!id) return NextResponse.json({ error: "Missing id" }, { status: 400 });

  const alert = await prisma.alert.findUnique({ where: { id } });
  if (!alert) return NextResponse.json({ error: "Alert not found" }, { status: 404 });

  const now = new Date();
  await prisma.alert.update({ where: { id }, data: { acknowledgedBy: auth.user.id, acknowledgedAt: now } });
  await writeAuditLog({ actorId: auth.user.id, action: "ALERT_ACKNOWLEDGED", after: { alertId: id } });

  return NextResponse.json({ ok: true });
}, [Role.SUPER_ADMIN]);
