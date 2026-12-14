import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { Role } from "@prisma/client";
import prisma from "@/lib/db";
import { withAuth } from "@/lib/auth";
import { validateSplit, allocateSplitByPaise } from "@/lib/billing";

const schema = z.object({
  mode: z.enum(["EVEN", "PERCENTAGE", "LOSER_PAYS", "CUSTOM"]).default("CUSTOM"),
  splits: z.array(z.object({
    playerLabel: z.string(),
    ratioPct: z.number().int().min(0).max(100),
    amountPaise: z.number().int().min(0),
    customerId: z.string().optional(),
  })).min(1).max(8),
});

export const POST = withAuth(async (request, auth, params) => {
  const sessionId = params?.sessionId;
  if (!sessionId) return NextResponse.json({ error: "Missing sessionId" }, { status: 400 });

  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid body" }, { status: 400 }); }

  const parsed = schema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });

  const bill = await prisma.bill.findUnique({ where: { sessionId } });
  if (!bill) return NextResponse.json({ error: "Bill not found" }, { status: 404 });

  const normalized = parsed.data.splits;
  let toValidate = normalized;
  if (parsed.data.mode === "EVEN") {
    const ratio = Math.floor(100 / normalized.length);
    const ratios = normalized.map((_, i) => i === normalized.length - 1 ? 100 - ratio * (normalized.length - 1) : ratio);
    const amounts = allocateSplitByPaise(normalized.map(s => s.playerLabel), ratios, bill.totalPaise);
    toValidate = normalized.map((s, i) => ({ ...s, ratioPct: ratios[i], amountPaise: amounts[i] }));
  }
  if (parsed.data.mode === "PERCENTAGE" || parsed.data.mode === "LOSER_PAYS") {
    const ratios = parsed.data.mode === "LOSER_PAYS"
      ? normalized.map((_, i) => i === normalized.length - 1 ? 100 : 0)
      : normalized.map(s => s.ratioPct);
    const amounts = allocateSplitByPaise(normalized.map(s => s.playerLabel), ratios, bill.totalPaise);
    toValidate = normalized.map((s, i) => ({ ...s, ratioPct: ratios[i], amountPaise: amounts[i] }));
  }
  const error = validateSplit(toValidate, bill.totalPaise);
  if (error) return NextResponse.json({ error }, { status: 422 });

  // Delete existing splits and re-create
  await prisma.$transaction([
    prisma.billSplit.deleteMany({ where: { billId: bill.id } }),
    prisma.sessionSplit.deleteMany({ where: { sessionId } }),
    ...toValidate.map((s) =>
      prisma.billSplit.create({
        data: { billId: bill.id, playerLabel: s.playerLabel, ratioPct: s.ratioPct, amountPaise: s.amountPaise, customerId: s.customerId ?? null },
      })
    ),
    ...toValidate.map((s) =>
      prisma.sessionSplit.create({
        data: {
          sessionId,
          mode: parsed.data.mode as "EVEN" | "PERCENTAGE" | "LOSER_PAYS" | "CUSTOM",
          playerId: s.customerId ?? s.playerLabel,
          playerLabel: s.playerLabel,
          customerId: s.customerId ?? null,
          sharePct: s.ratioPct,
          sharePaise: s.amountPaise,
        },
      })
    ),
  ]);

  return NextResponse.json({ ok: true });
}, [Role.STAFF, Role.SUPER_ADMIN]);
