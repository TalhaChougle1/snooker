import { NextResponse } from "next/server";
import { Role } from "@prisma/client";
import prisma from "@/lib/db";
import { withAuth } from "@/lib/auth";
import { scopedBranchWhere } from "@/lib/branches";
import { dailyTotals, generateInsights } from "@/lib/reports";

function istStart(date: string) {
  return new Date(`${date}T00:00:00+05:30`);
}
function istEnd(date: string) {
  return new Date(`${date}T23:59:59.999+05:30`);
}

export const GET = withAuth(async (request, auth) => {
  const { searchParams } = new URL(request.url);
  const date = searchParams.get("date") ?? new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
  const to = searchParams.get("to") ?? date;
  const branchParam = searchParams.get("branch");
  const branchWhere = auth.user.role === Role.SUPER_ADMIN && branchParam && branchParam !== "all"
    ? { branchId: branchParam }
    : scopedBranchWhere(request, auth);
  if (!branchWhere) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const start = istStart(date);
  const end = istEnd(to);
  const bills = await prisma.bill.findMany({
    where: { ...branchWhere, createdAt: { gte: start, lte: end } },
    include: {
      session: { include: { table: true, staff: true } },
      payments: true,
      corrections: true,
    },
    orderBy: { createdAt: "asc" },
  });
  const sessions = await prisma.tableSession.findMany({
    where: { ...branchWhere, startedAt: { gte: start, lte: end } },
    include: { table: true, bill: true },
  });
  const refunds = await prisma.billCorrection.findMany({
    where: { ...branchWhere, createdAt: { gte: start, lte: end } },
  });
  const stock = await prisma.stockItem.findMany({ where: { ...branchWhere } });
  const lowStock = stock.filter((item) => item.quantityBase <= item.reorderLevel);

  const reportBills = bills.map((bill) => ({
    id: bill.id,
    billNumber: bill.billNumber,
    subtotalPaise: bill.subtotalPaise,
    discountPaise: bill.discountPaise,
    taxableTablePaise: bill.taxableTablePaise,
    taxableFoodPaise: bill.taxableFoodPaise,
    cgstPaise: bill.cgstPaise,
    sgstPaise: bill.sgstPaise,
    totalPaise: bill.totalPaise,
    isVoided: bill.isVoided,
    createdAt: bill.createdAt,
    session: { table: { id: bill.session.table.id, name: bill.session.table.name, type: bill.session.table.type }, staff: { name: bill.session.staff.name } },
    payments: bill.payments.map((payment) => ({ amountPaise: payment.amountPaise, method: payment.method, status: payment.status, createdAt: payment.createdAt })),
  }));
  const totals = dailyTotals(reportBills, sessions.map((session) => ({
    id: session.id,
    isVoided: session.isVoided,
    startedAt: session.startedAt,
    endedAt: session.endedAt,
  })), refunds.reduce((sum, correction) => sum + correction.amountPaise, 0));

  const gst = bills.reduce((out, bill) => {
    if (bill.isVoided) return out;
    out.taxableTablePaise += bill.taxableTablePaise;
    out.taxableFoodPaise += bill.taxableFoodPaise;
    out.cgstPaise += bill.cgstPaise;
    out.sgstPaise += bill.sgstPaise;
    out.invoiceCount += 1;
    return out;
  }, { taxableTablePaise: 0, taxableFoodPaise: 0, cgstPaise: 0, sgstPaise: 0, invoiceCount: 0 });

  const hourlyRevenue: Record<number, number> = {};
  for (const bill of reportBills) {
    const hour = Number(bill.createdAt.toLocaleString("en-GB", { hour: "2-digit", hour12: false, timeZone: "Asia/Kolkata" }));
    hourlyRevenue[hour] = (hourlyRevenue[hour] ?? 0) + bill.totalPaise;
  }
  const tableCount = await prisma.table.count({ where: { ...branchWhere } });
  const vipCount = await prisma.table.count({ where: { ...branchWhere, type: "VIP" } });
  const activeSessions = sessions.filter((session) => !session.endedAt).length;
  const idleSince = new Date(Date.now() - 30 * 60 * 1000);
  const idleTableCount = await prisma.table.count({
    where: { ...branchWhere, status: "FREE", updatedAt: { lt: idleSince } },
  });
  const insights = generateInsights({
    hourlyRevenue,
    weeklyRevenue: [totals.grossRevenuePaise * 0.8, totals.grossRevenuePaise],
    vipUtilizationPct: vipCount ? (activeSessions / vipCount) * 100 : 0,
    standardUtilizationPct: tableCount - vipCount ? (activeSessions / (tableCount - vipCount)) * 100 : 0,
    creditOutPaise: totals.creditPaise,
    creditLimitPaise: 200000,
    idleTableCount,
    lowStockCount: lowStock.length,
  });

  const invoices = bills.filter((bill) => !bill.isVoided).map((bill) => ({
    id: bill.id,
    billNumber: bill.billNumber,
    createdAt: bill.createdAt,
    taxableTablePaise: bill.taxableTablePaise,
    taxableFoodPaise: bill.taxableFoodPaise,
    cgstPaise: bill.cgstPaise,
    sgstPaise: bill.sgstPaise,
    totalPaise: bill.totalPaise,
  }));
  const sessionDetails = sessions.map((session) => ({
    id: session.id,
    tableName: session.table.name,
    startedAt: session.startedAt,
    endedAt: session.endedAt,
    isVoided: session.isVoided,
    bill: session.bill ? {
      id: session.bill.id,
      billNumber: session.bill.billNumber,
      totalPaise: session.bill.totalPaise,
      status: session.bill.status,
    } : null,
  }));

  const branchList = await prisma.branch.findMany({
    select: { id: true, name: true },
  });
  return NextResponse.json({ date, to, totals, gst, invoices, sessionDetails, insights, branches: branchList, close: await prisma.dayClose.findFirst({
    where: { ...branchWhere, date },
    orderBy: [{ revision: "desc" }],
  }) });
}, [Role.SUPER_ADMIN, Role.STAFF]);
