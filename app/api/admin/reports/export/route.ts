import { NextResponse } from "next/server";
import { Role } from "@prisma/client";
import prisma from "@/lib/db";
import { withAuth } from "@/lib/auth";
import { scopedBranchWhere } from "@/lib/branches";

function start(date: string) { return new Date(`${date}T00:00:00+05:30`); }
function end(date: string) { return new Date(`${date}T23:59:59.999+05:30`); }

export const GET = withAuth(async (request, auth) => {
  const { searchParams } = new URL(request.url);
  const format = searchParams.get("format") ?? "csv";
  const date = searchParams.get("date") ?? new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
  const to = searchParams.get("to") ?? date;
  const branchParam = searchParams.get("branch");
  const branchWhere = auth.user.role === Role.SUPER_ADMIN && branchParam && branchParam !== "all"
    ? { branchId: branchParam }
    : scopedBranchWhere(request, auth);
  if (!branchWhere) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const bills = await prisma.bill.findMany({
    where: { ...branchWhere, createdAt: { gte: start(date), lte: end(to) } },
    include: { session: { include: { table: true } } },
    orderBy: { createdAt: "asc" },
  });
  const lines = [
    ["Bill Number", "Date", "Table", "Table Revenue", "Food Revenue", "CGST", "SGST", "Discount", "Total", "Status"].join(","),
    ...bills.map((bill) => [
      bill.billNumber,
      bill.createdAt.toISOString(),
      bill.session.table.name,
      (bill.taxableTablePaise / 100).toFixed(2),
      (bill.taxableFoodPaise / 100).toFixed(2),
      (bill.cgstPaise / 100).toFixed(2),
      (bill.sgstPaise / 100).toFixed(2),
      (bill.discountPaise / 100).toFixed(2),
      (bill.totalPaise / 100).toFixed(2),
      bill.isVoided ? "VOID" : bill.status,
    ].join(",")),
  ];
  if (format === "csv") {
    return new NextResponse(lines.join("\n"), { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="gst-report-${date}-${to}.csv"` } });
  }
  const html = `<!doctype html><html><head><title>GST Report ${date}</title><style>body{font-family:Arial;padding:24px}table{border-collapse:collapse;width:100%}th,td{border:1px solid #ccc;padding:6px;text-align:left}@media print{button{display:none}}</style></head><body><h1>GST Invoice Report</h1><p>${date}${date !== to ? ` to ${to}` : ""}</p><button onclick="print()">Print / Save PDF</button><table><thead><tr>${["Bill","Date","Table","Table","Food","CGST","SGST","Discount","Total","Status"].map((h) => `<th>${h}</th>`).join("")}</tr></thead><tbody>${bills.map((bill) => `<tr><td>${bill.billNumber}</td><td>${bill.createdAt.toLocaleString("en-IN")}</td><td>${bill.session.table.name}</td><td>${(bill.taxableTablePaise / 100).toFixed(2)}</td><td>${(bill.taxableFoodPaise / 100).toFixed(2)}</td><td>${(bill.cgstPaise / 100).toFixed(2)}</td><td>${(bill.sgstPaise / 100).toFixed(2)}</td><td>${(bill.discountPaise / 100).toFixed(2)}</td><td>${(bill.totalPaise / 100).toFixed(2)}</td><td>${bill.isVoided ? "VOID" : bill.status}</td></tr>`).join("")}</tbody></table></body></html>`;
  return new NextResponse(html, { headers: { "Content-Type": "text/html; charset=utf-8" } });
}, [Role.SUPER_ADMIN, Role.STAFF]);
