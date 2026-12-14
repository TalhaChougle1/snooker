import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import prisma from "@/lib/db";
import { resolvePublicTable } from "@/lib/public-qr";
import { checkPublicQrRateLimit } from "@/lib/qr";
import { QrActionType } from "@prisma/client";

const schema = z.object({
  customerName: z.string().trim().min(1).max(80).optional(),
  phone: z.string().trim().max(20).optional(),
  billingMode: z.enum(["PER_FRAME", "PER_MINUTE", "PER_HOUR"]).default("PER_MINUTE"),
  gameType: z.enum(["SINGLES", "DOUBLES"]).default("SINGLES"),
  bookedMinutes: z.number().int().positive().max(720).default(60),
});

export async function POST(request: NextRequest, context: { params: Promise<{ token: string }> }) {
  const { token } = await context.params;
  const ip = request.headers.get("x-forwarded-for") ?? "public";
  if (!checkPublicQrRateLimit(`qr-start:${ip}`, 10, 60_000)) return NextResponse.json({ error: "Too many requests" }, { status: 429 });
  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid body" }, { status: 400 }); }
  const parsed = schema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  const record = await resolvePublicTable(token);
  if (!record) return NextResponse.json({ error: "Invalid or revoked QR" }, { status: 404 });
  const table = record.table;
  if (["RUNNING", "PAUSED", "TIME_OVER", "MAINTENANCE"].includes(table.status)) {
    return NextResponse.json({ error: "Table is not available" }, { status: 409 });
  }
  const pending = await prisma.publicStartRequest.findFirst({
    where: { tableId: table.id, status: "PENDING", expiresAt: { gt: new Date() } },
  });
  if (pending) return NextResponse.json({ error: "A start request is already pending" }, { status: 409 });

  const data = parsed.data;
  const created = await prisma.publicStartRequest.create({
    data: {
      branchId: table.branchId!,
      tableId: table.id,
      customerName: data.customerName ?? null,
      phone: data.phone ?? null,
      billingMode: data.billingMode,
      gameType: data.gameType,
      bookedMinutes: data.bookedMinutes,
      expiresAt: new Date(Date.now() + 30 * 60_000),
    },
  });
  await prisma.qrActionAudit.create({
    data: { branchId: table.branchId!, tableId: table.id, action: QrActionType.START, entityId: created.id, ipAddress: ip, details: "{}" },
  });
  return NextResponse.json({ id: created.id, status: created.status }, { status: 201 });
}
