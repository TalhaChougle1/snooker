import { NextResponse } from "next/server";
import { z } from "zod";
import { Role, SalaryStatus } from "@prisma/client";
import prisma from "@/lib/db";
import { withAuth } from "@/lib/auth";
import { scopedBranchWhere } from "@/lib/branches";
import { calculateSalarySlip } from "@/lib/staff-salary";
import { writeAuditLog } from "@/lib/audit";

export const GET = withAuth(async (request, auth) => {
  const branchWhere = scopedBranchWhere(request, auth);
  if (!branchWhere) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const month = new URL(request.url).searchParams.get("month");
  const runs = await prisma.salaryRun.findMany({
    where: { ...branchWhere, ...(month ? { month } : {}) },
    include: {
      branch: { select: { id: true, name: true } },
      slips: { include: { user: { select: { id: true, name: true, email: true, role: true } } }, orderBy: { user: { name: "asc" } } },
    },
    orderBy: { month: "desc" },
  });
  return NextResponse.json(runs);
}, [Role.SUPER_ADMIN]);

const createSchema = z.object({
  branchId: z.string().min(1),
  month: z.string().regex(/^\d{4}-\d{2}$/),
  advances: z.record(z.string(), z.number().int().min(0)).optional(),
  deductions: z.record(z.string(), z.number().int().min(0)).optional(),
  incentives: z.record(z.string(), z.number().int().min(0)).optional(),
});

export const POST = withAuth(async (request, auth) => {
  const parsed = createSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid salary run" }, { status: 400 });
  const branch = await prisma.branch.findUnique({ where: { id: parsed.data.branchId } });
  if (!branch) return NextResponse.json({ error: "Branch not found" }, { status: 404 });

  const selected = request.cookies.get("ace_branch")?.value;
  if (selected && selected !== "all" && selected !== branch.id) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const start = new Date(`${parsed.data.month}-01T00:00:00.000Z`);
  const end = new Date(start);
  end.setUTCMonth(end.getUTCMonth() + 1);
  const profiles = await prisma.staffProfile.findMany({
    where: { branchId: branch.id, user: { disabledAt: null } },
    include: { user: true },
  });

  const run = await prisma.salaryRun.upsert({
    where: { branchId_month: { branchId: branch.id, month: parsed.data.month } },
    update: { finalizedAt: null, status: SalaryStatus.DRAFT },
    create: { branchId: branch.id, month: parsed.data.month, status: SalaryStatus.DRAFT, createdById: auth.user.id },
  });

  for (const profile of profiles) {
    const entries = await prisma.attendanceEntry.findMany({
      where: { branchId: branch.id, userId: profile.userId, date: { gte: start, lt: end } },
    });
    const adjustment = (map: Record<string, number> | undefined) => map?.[profile.userId] ?? 0;
    const amounts = calculateSalarySlip({
      baseSalaryPaise: profile.baseSalaryPaise,
      entries: entries.map(e => ({ status: e.status, workedMinutes: e.workedMinutes })),
      advancesPaise: adjustment(parsed.data.advances),
      deductionsPaise: adjustment(parsed.data.deductions),
      incentivesPaise: adjustment(parsed.data.incentives),
    });
    await prisma.salarySlip.upsert({
      where: { runId_userId: { runId: run.id, userId: profile.userId } },
      update: {
        baseSalaryPaise: profile.baseSalaryPaise,
        attendancePayPaise: amounts.attendancePayPaise,
        workedMinutes: amounts.workedMinutes,
        advancesPaise: amounts.advancesPaise,
        deductionsPaise: amounts.deductionsPaise,
        incentivesPaise: amounts.incentivesPaise,
        netPayPaise: amounts.netPayPaise,
        paidAt: null,
        paidById: null,
      },
      create: {
        runId: run.id, branchId: branch.id, userId: profile.userId,
        baseSalaryPaise: profile.baseSalaryPaise,
        attendancePayPaise: amounts.attendancePayPaise,
        workedMinutes: amounts.workedMinutes,
        advancesPaise: amounts.advancesPaise,
        deductionsPaise: amounts.deductionsPaise,
        incentivesPaise: amounts.incentivesPaise,
        netPayPaise: amounts.netPayPaise,
      },
    });
  }

  await writeAuditLog({ actorId: auth.user.id, branchId: branch.id, action: "SALARY_RUN_CREATED", after: { runId: run.id, month: parsed.data.month, staffCount: profiles.length } });
  return NextResponse.json(run, { status: 201 });
}, [Role.SUPER_ADMIN]);
