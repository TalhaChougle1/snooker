import { NextResponse } from "next/server";
import { Role } from "@prisma/client";
import { z } from "zod";
import prisma from "@/lib/db";
import { withAuth } from "@/lib/auth";
import { assertBranchAccess } from "@/lib/branches";

const addSchema = z.object({
  customerId: z.string().optional(),
  displayName: z.string().min(1),
  phone: z.string().optional(),
});

export const POST = withAuth(async (request, auth, params) => {
  const id = params?.id;
  if (!id) return NextResponse.json({ error: "Missing session id" }, { status: 400 });
  const session = await prisma.tableSession.findUnique({ where: { id }, include: { players: true } });
  if (!session) return NextResponse.json({ error: "Session not found" }, { status: 404 });
  if (!(await assertBranchAccess(request, auth, session.branchId))) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  if (session.endedAt) return NextResponse.json({ error: "Session already ended" }, { status: 409 });
  const parsed = addSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  const membership = parsed.data.customerId
    ? await prisma.membership.findUnique({ where: { userId: parsed.data.customerId } })
    : null;
  const player = await prisma.sessionPlayer.create({
    data: {
      sessionId: id,
      customerId: parsed.data.customerId ?? null,
      displayName: parsed.data.displayName,
      phone: parsed.data.phone ?? null,
      membershipSnapshot: membership ? JSON.stringify({ tier: membership.tier, endDate: membership.endDate }) : "{}",
    },
  });
  return NextResponse.json(player, { status: 201 });
}, [Role.STAFF, Role.SUPER_ADMIN]);

export const DELETE = withAuth(async (request, auth, params) => {
  const id = params?.id;
  if (!id) return NextResponse.json({ error: "Missing session id" }, { status: 400 });
  const { searchParams } = new URL(request.url);
  const playerId = searchParams.get("playerId");
  if (!playerId) return NextResponse.json({ error: "playerId required" }, { status: 400 });
  const session = await prisma.tableSession.findUnique({ where: { id } });
  if (!session) return NextResponse.json({ error: "Session not found" }, { status: 404 });
  if (!(await assertBranchAccess(request, auth, session.branchId))) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  await prisma.sessionPlayer.updateMany({
    where: { id: playerId, sessionId: id, leaveAt: null },
    data: { leaveAt: new Date() },
  });
  return NextResponse.json({ ok: true });
}, [Role.STAFF, Role.SUPER_ADMIN]);
