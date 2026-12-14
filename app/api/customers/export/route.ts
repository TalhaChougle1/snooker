import { NextResponse } from "next/server";
import { Role } from "@prisma/client";
import prisma from "@/lib/db";
import { withAuth } from "@/lib/auth";
import { getCustomerBalance } from "@/lib/credit";
import { escapeCsvRow } from "@/lib/csv";

export const GET = withAuth(async (request, auth) => {
  const customers = await prisma.user.findMany({
    where: {
      role: "CUSTOMER",
      ...(auth.user.role === Role.STAFF ? {
        customerSessions: { some: { branchId: auth.user.branchId } },
      } : {}),
    },
    include: { membership: true },
    orderBy: { name: "asc" },
  });
  const rows = await Promise.all(customers.map(async (customer) => {
    let tags: string[] = [];
    try { tags = JSON.parse(customer.tagsJson); } catch {}
    const due = await getCustomerBalance(customer.id);
    const row = [
      customer.name,
      customer.phone ?? "",
      customer.email,
      customer.membership?.tier ?? "NONE",
      customer.totalVisits,
      (customer.totalSpendPaise / 100).toFixed(2),
      (due / 100).toFixed(2),
      customer.lastVisitAt?.toISOString() ?? "",
      tags.join("; "),
      customer.notes ?? "",
    ];
    return escapeCsvRow(row);
  }));
  const csv = [
    '"Name","Phone","Email","Tier","Visits","Spend","Due","Last Visit","Tags","Notes"',
    ...rows,
  ].join("\r\n");
  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": 'attachment; filename="customers.csv"',
    },
  });
}, [Role.STAFF, Role.SUPER_ADMIN]);
