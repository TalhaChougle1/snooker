import { NextRequest, NextResponse } from "next/server";
import { Role } from "@prisma/client";
import prisma from "@/lib/db";
import { withAuth } from "@/lib/auth";
import { scopedBranchWhere } from "@/lib/branches";

export const GET = withAuth(async (request, auth) => {
  const scope = scopedBranchWhere(request, auth);
  if (!scope) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const [starts, payments, tables] = await Promise.all([
    prisma.publicStartRequest.findMany({
      where: { ...scope, status: "PENDING", expiresAt: { gt: new Date() } },
      include: { table: { select: { id: true, name: true } } },
      orderBy: { createdAt: "desc" },
    }),
    prisma.qrPaymentRequest.findMany({
      where: { ...scope, status: "PENDING", expiresAt: { gt: new Date() } },
      include: { table: { select: { id: true, name: true } } },
      orderBy: { createdAt: "desc" },
    }),
    prisma.table.count({ where: scope }),
  ]);
  return NextResponse.json({
    startCount: starts.length,
    paymentCount: payments.length,
    tableCount: tables,
    starts: starts.map((row) => ({ id: row.id, tableId: row.tableId, tableName: row.table.name, customerName: row.customerName, createdAt: row.createdAt })),
    payments: payments.map((row) => ({ id: row.id, tableId: row.tableId, tableName: row.table.name, amountPaise: row.serverAmountPaise, createdAt: row.createdAt })),
  });
}, [Role.STAFF, Role.SUPER_ADMIN]);
