import { NextResponse } from "next/server";
import { Role, SalaryStatus } from "@prisma/client";
import prisma from "@/lib/db";
import { withAuth } from "@/lib/auth";
import { writeAuditLog } from "@/lib/audit";

export const POST = withAuth(async (request, auth, params) => {
  const id = params?.id;
  if (!id) return NextResponse.json({ error: "Missing salary slip" }, { status: 400 });
  const slip = await prisma.salarySlip.findUnique({ where: { id }, include: { run: true } });
  if (!slip) return NextResponse.json({ error: "Salary slip not found" }, { status: 404 });
  const selected = request.cookies.get("ace_branch")?.value;
  if (selected && selected !== "all" && selected !== slip.branchId) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  await prisma.$transaction([
    prisma.salarySlip.update({ where: { id }, data: { paidAt: new Date(), paidById: auth.user.id } }),
    prisma.salaryRun.update({ where: { id: slip.runId }, data: { status: SalaryStatus.PAID, finalizedAt: new Date() } }),
  ]);
  await writeAuditLog({ actorId: auth.user.id, branchId: slip.branchId, action: "SALARY_SLIP_PAID", after: { slipId: id, userId: slip.userId } });
  return NextResponse.json({ ok: true });
}, [Role.SUPER_ADMIN]);
