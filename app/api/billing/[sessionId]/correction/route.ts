import { NextResponse } from "next/server";
import { Role } from "@prisma/client";
import { z } from "zod";
import prisma from "@/lib/db";
import { withAuth } from "@/lib/auth";
import { assertBranchAccess } from "@/lib/branches";
import { allocateCreditNoteNumber } from "@/lib/billing/number";

export const POST = withAuth(async (request, auth, params) => {
  const sessionId = params?.sessionId;
  if (!sessionId) return NextResponse.json({ error: "Missing sessionId" }, { status: 400 });
  const parsed = z.object({
    amountPaise: z.number().int().positive(),
    reason: z.string().min(3),
  }).safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });

  const bill = await prisma.bill.findUnique({ where: { sessionId } });
  if (!bill) return NextResponse.json({ error: "Bill not found" }, { status: 404 });
  if (!(await assertBranchAccess(request, auth, bill.branchId))) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  if (parsed.data.amountPaise > bill.totalPaise) return NextResponse.json({ error: "Correction exceeds bill total" }, { status: 422 });

  const creditNoteNo = await allocateCreditNoteNumber(bill.branchId);
  const correction = await prisma.$transaction(async (tx) => {
    const created = await tx.billCorrection.create({
      data: {
        branchId: bill.branchId,
        originalBillId: bill.id,
        creditNoteNo,
        amountPaise: parsed.data.amountPaise,
        reason: parsed.data.reason,
        staffId: auth.user.id,
      },
    });
    await tx.bill.update({
      where: { id: bill.id },
      data: { status: "CREDIT_NOTE", isVoided: true },
    });
    return created;
  });
  return NextResponse.json(correction, { status: 201 });
}, [Role.SUPER_ADMIN]);
