import { NextResponse } from "next/server";
import { Role } from "@prisma/client";
import prisma from "@/lib/db";
import { withAuth } from "@/lib/auth";

const paise = (value: number) => `₹${(value / 100).toFixed(2)}`;

export const GET = withAuth(async (request, auth, params) => {
  const id = params?.id;
  if (!id) return new NextResponse("Missing salary slip", { status: 400 });
  const slip = await prisma.salarySlip.findUnique({
    where: { id },
    include: { user: true, branch: true, run: true },
  });
  if (!slip) return new NextResponse("Salary slip not found", { status: 404 });
  const selected = request.cookies.get("ace_branch")?.value;
  if (selected && selected !== "all" && selected !== slip.branchId) return new NextResponse("Forbidden", { status: 403 });

  const html = `<!doctype html><html><head><meta charset="utf-8"><title>Salary Slip</title>
  <style>@page{margin:12mm}body{font-family:Arial,sans-serif;color:#111;max-width:800px;margin:auto}h1{margin-bottom:4px}.meta{color:#555;border-bottom:2px solid #111;padding-bottom:12px}.row{display:flex;justify-content:space-between;border-bottom:1px solid #ddd;padding:10px 0}.net{font-size:22px;font-weight:bold;margin-top:16px}@media print{button{display:none}}</style></head>
  <body><button onclick="window.print()">Print / Save PDF</button><h1>Salary Slip</h1><div class="meta">${slip.branch.name} · ${slip.run.month}</div>
  <h2>${slip.user.name}</h2><div class="row"><span>Base salary</span><strong>${paise(slip.baseSalaryPaise)}</strong></div>
  <div class="row"><span>Attendance pay</span><strong>${paise(slip.attendancePayPaise)}</strong></div>
  <div class="row"><span>Advances</span><strong>-${paise(slip.advancesPaise)}</strong></div>
  <div class="row"><span>Deductions</span><strong>-${paise(slip.deductionsPaise)}</strong></div>
  <div class="row"><span>Incentives</span><strong>+${paise(slip.incentivesPaise)}</strong></div>
  <div class="row net"><span>Net pay</span><strong>${paise(slip.netPayPaise)}</strong></div>
  <p>${slip.paidAt ? `Paid on ${new Date(slip.paidAt).toLocaleString("en-IN")}` : "Payment pending"}</p></body></html>`;
  return new NextResponse(html, { headers: { "Content-Type": "text/html; charset=utf-8" } });
}, [Role.SUPER_ADMIN]);
