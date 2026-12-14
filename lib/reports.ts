export type ReportPayment = { amountPaise: number; method: string; status: string; createdAt: Date };
export type ReportBill = {
  id: string;
  billNumber: string;
  subtotalPaise: number;
  discountPaise: number;
  taxableTablePaise: number;
  taxableFoodPaise: number;
  cgstPaise: number;
  sgstPaise: number;
  totalPaise: number;
  isVoided: boolean;
  createdAt: Date;
  session: { table: { id: string; name: string; type: string }; staff: { name: string } };
  payments: ReportPayment[];
};

export function sumMoney(values: number[]): number {
  return values.reduce((sum, value) => sum + value, 0);
}

export function calculateGst(taxableTablePaise: number, taxableFoodPaise: number, tablePct = 18, foodPct = 5) {
  const tableCgst = Math.round((taxableTablePaise * tablePct) / 200);
  const tableSgst = tableCgst;
  const foodCgst = Math.round((taxableFoodPaise * foodPct) / 200);
  const foodSgst = foodCgst;
  return {
    tableCgstPaise: tableCgst,
    tableSgstPaise: tableSgst,
    foodCgstPaise: foodCgst,
    foodSgstPaise: foodSgst,
    cgstPaise: tableCgst + foodCgst,
    sgstPaise: tableSgst + foodSgst,
  };
}

export function dailyTotals(bills: ReportBill[], allSessions: Array<{ id: string; isVoided: boolean; startedAt: Date; endedAt: Date | null }>, refundsPaise = 0) {
  const activeBills = bills.filter((bill) => !bill.isVoided);
  const payments = activeBills.flatMap((bill) => bill.payments).filter((payment) => payment.status === "VERIFIED");
  const paymentSplit = payments.reduce<Record<string, number>>((out, payment) => {
    out[payment.method] = (out[payment.method] ?? 0) + payment.amountPaise;
    return out;
  }, {});
  const tableRevenue = sumMoney(activeBills.map((bill) => bill.taxableTablePaise));
  const foodRevenue = sumMoney(activeBills.map((bill) => bill.taxableFoodPaise));
  const discounts = sumMoney(activeBills.map((bill) => bill.discountPaise));
  const tableMap = new Map<string, { name: string; revenuePaise: number }>();
  const staffMap = new Map<string, number>();
  for (const bill of activeBills) {
    const table = bill.session.table;
    tableMap.set(table.id, { name: table.name, revenuePaise: (tableMap.get(table.id)?.revenuePaise ?? 0) + bill.totalPaise });
    const staffName = bill.session.staff.name;
    staffMap.set(staffName, (staffMap.get(staffName) ?? 0) + bill.totalPaise);
  }
  const orderedSessions = allSessions.filter((session) => !session.isVoided).sort((a, b) => a.startedAt.getTime() - b.startedAt.getTime());
  return {
    opening: orderedSessions[0]?.startedAt.toISOString() ?? null,
    closing: [...orderedSessions].sort((a, b) => (b.endedAt?.getTime() ?? b.startedAt.getTime()) - (a.endedAt?.getTime() ?? a.startedAt.getTime()))[0]?.endedAt?.toISOString() ?? null,
    sessionCount: allSessions.length,
    voidCount: allSessions.filter((session) => session.isVoided).length + bills.filter((bill) => bill.isVoided).length,
    tableRevenuePaise: tableRevenue,
    foodRevenuePaise: foodRevenue,
    grossRevenuePaise: tableRevenue + foodRevenue,
    paymentSplit,
    creditPaise: paymentSplit.CREDIT ?? 0,
    discountsPaise: discounts,
    refundsPaise: refundsPaise,
    staffTotals: [...staffMap].map(([name, revenuePaise]) => ({ name, revenuePaise })),
    topTables: [...tableMap].map(([id, row]) => ({ id, ...row })).sort((a, b) => b.revenuePaise - a.revenuePaise),
  };
}

export function dayCloseDifference(expectedCashPaise: number, countedCashPaise: number) {
  return countedCashPaise - expectedCashPaise;
}

export type InsightInput = {
  hourlyRevenue?: Record<number, number>;
  weeklyRevenue?: number[];
  standardUtilizationPct?: number;
  vipUtilizationPct?: number;
  customerGapDays?: number[];
  creditOutPaise?: number;
  creditLimitPaise?: number;
  foodMarginPct?: number;
  staffDiscountRatio?: number;
  idleTableCount?: number;
  lowStockCount?: number;
};

export function generateInsights(input: InsightInput) {
  const revenueEntries = Object.entries(input.hourlyRevenue ?? {}).map(([hour, value]) => ({ hour: Number(hour), value }));
  const peak = revenueEntries.sort((a, b) => b.value - a.value)[0];
  const quiet = revenueEntries.sort((a, b) => a.value - b.value)[0];
  const cards: Array<{ title: string; detail: string; severity: "info" | "warning" | "critical"; link: string }> = [
    { title: "Peak hour", detail: peak ? `${peak.hour}:00 is the strongest revenue hour.` : "No hourly revenue history.", severity: "info", link: "/admin/reports" },
    { title: "Quiet hour", detail: quiet ? `${quiet.hour}:00 is the quietest revenue hour.` : "No hourly revenue history.", severity: "info", link: "/admin/reports" },
    { title: "Table utilization", detail: `VIP ${Math.round(input.vipUtilizationPct ?? 0)}% · Standard ${Math.round(input.standardUtilizationPct ?? 0)}%`, severity: "info", link: "/admin/reports" },
    { title: "Weekly trend", detail: ((input.weeklyRevenue?.at(-1) ?? 0) >= (input.weeklyRevenue?.at(-2) ?? 0)) ? "Revenue is trending upward." : "Revenue is down this week.", severity: "info", link: "/admin/reports" },
  ];
  if ((input.customerGapDays ?? []).some((days) => days >= 30)) cards.push({ title: "Customer gaps", detail: "Some customers have not visited for 30+ days.", severity: "warning", link: "/admin/customers" });
  if ((input.creditOutPaise ?? 0) / Math.max(input.creditLimitPaise ?? 1, 1) >= 0.8) cards.push({ title: "Credit risk", detail: "Outstanding credit is near the configured limit.", severity: "critical", link: "/admin/credit-ledger" });
  if ((input.foodMarginPct ?? 100) < 25) cards.push({ title: "Food margin", detail: "Food margin is below 25%. Review low-margin items.", severity: "warning", link: "/admin/menu" });
  if ((input.staffDiscountRatio ?? 0) > 0.15) cards.push({ title: "Staff patterns", detail: "Discount or credit activity is above the 15% pattern threshold.", severity: "warning", link: "/admin/activity" });
  if ((input.idleTableCount ?? 0) > 0) cards.push({ title: "Idle tables", detail: `${input.idleTableCount} table(s) idle for more than 30 minutes.`, severity: "warning", link: "/reception" });
  if ((input.lowStockCount ?? 0) > 0) cards.push({ title: "Low stock", detail: `${input.lowStockCount} stock item(s) are below reorder level.`, severity: "warning", link: "/admin/stock" });
  const actions = [
    "Run a promotion during the quietest hour.",
    "Follow up with customers inactive for 30+ days.",
    "Review low-stock and low-margin items before closing.",
  ];
  return { cards, suggestedActions: actions };
}
