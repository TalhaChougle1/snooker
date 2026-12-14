import { NextResponse } from "next/server";
import { z } from "zod";
import { Role, TableStatus } from "@prisma/client";
import prisma from "@/lib/db";
import { withAuth } from "@/lib/auth";
import { writeAuditLog } from "@/lib/audit";
import { broadcastTableUpdate } from "@/lib/sse";
import { assertBranchAccess } from "@/lib/branches";

const schema = z.object({
  status: z.enum(["FREE", "MAINTENANCE"]),
});

export const PATCH = withAuth(async (request, auth, params) => {
  const id = params?.id;
  if (!id) return NextResponse.json({ error: "Missing table id" }, { status: 400 });

  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid body" }, { status: 400 }); }
  const parsed = schema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });

  const table = await prisma.table.findUnique({ where: { id } });
  if (!table) return NextResponse.json({ error: "Table not found" }, { status: 404 });
  if (!(await assertBranchAccess(request, auth, table.branchId))) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const activeSession = await prisma.tableSession.findFirst({
    where: { tableId: id, endedAt: null, isVoided: false },
  });
  if (activeSession) {
    return NextResponse.json({ error: "Cannot toggle maintenance while a session is active" }, { status: 409 });
  }

  const nextStatus = parsed.data.status as TableStatus;
  const updated = await prisma.table.update({
    where: { id },
    data: { status: nextStatus },
  });

  broadcastTableUpdate({ tableId: id, status: nextStatus }, id);
  await writeAuditLog({
    actorId: auth.user.id,
    action: "TABLE_STATUS_CHANGED",
    before: { tableNumber: table.number, status: table.status },
    after: { tableNumber: table.number, status: nextStatus },
  });

  return NextResponse.json(updated);
}, [Role.SUPER_ADMIN]);
