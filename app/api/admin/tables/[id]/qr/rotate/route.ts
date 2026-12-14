import { NextRequest, NextResponse } from "next/server";
import { Role } from "@prisma/client";
import prisma from "@/lib/db";
import { withAuth } from "@/lib/auth";
import { assertBranchAccess } from "@/lib/branches";
import { signQrToken, hashQrToken } from "@/lib/qr";
import { writeAuditLog } from "@/lib/audit";

export const POST = withAuth(async (request, auth, params) => {
  const table = await prisma.table.findUnique({ where: { id: params?.id } });
  if (!table) return NextResponse.json({ error: "Table not found" }, { status: 404 });
  if (!(await assertBranchAccess(request, auth, table.branchId))) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  if (!table.branchId) return NextResponse.json({ error: "Table has no branch" }, { status: 409 });
  const signed = signQrToken(table.id);
  await prisma.tableQrToken.upsert({
    where: { tableId: table.id },
    update: { revokedAt: new Date(), activeAt: new Date(), tokenHash: hashQrToken(signed.token), nonce: signed.nonce },
    create: { branchId: table.branchId, tableId: table.id, tokenHash: hashQrToken(signed.token), nonce: signed.nonce },
  });
  await prisma.table.update({ where: { id: table.id }, data: { qrTokenId: signed.nonce } });
  await writeAuditLog({ actorId: auth.user.id, action: "QR_TOKEN_ROTATED", after: { tableId: table.id } });
  return NextResponse.json({ token: signed.token, tableName: table.name });
}, [Role.SUPER_ADMIN]);
