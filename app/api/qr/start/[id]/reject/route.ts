import { NextRequest, NextResponse } from "next/server";
import { Role } from "@prisma/client";
import prisma from "@/lib/db";
import { withAuth } from "@/lib/auth";
import { assertBranchAccess } from "@/lib/branches";
import { writeAuditLog } from "@/lib/audit";

export const POST = withAuth(async (request, auth, params) => {
  const row = await prisma.publicStartRequest.findUnique({ where: { id: params?.id } });
  if (!row) return NextResponse.json({ error: "Request not found" }, { status: 404 });
  if (!(await assertBranchAccess(request, auth, row.branchId))) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  if (row.status !== "PENDING") return NextResponse.json({ error: "Request is not pending" }, { status: 409 });
  await prisma.publicStartRequest.update({ where: { id: row.id }, data: { status: "REJECTED", rejectedAt: new Date() } });
  await writeAuditLog({ actorId: auth.user.id, action: "QR_START_REJECTED", after: { requestId: row.id } });
  return NextResponse.json({ status: "REJECTED" });
}, [Role.STAFF, Role.SUPER_ADMIN]);
