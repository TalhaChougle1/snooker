import { describe, it, expect } from "vitest";
import { calculateGst, dailyTotals, dayCloseDifference, generateInsights, type ReportBill } from "@/lib/reports";
import { canAccessBranch } from "@/lib/branches";
import { Role } from "@prisma/client";

describe("Phase 8 report calculations", () => {
  it("totals table/food revenue, payment split, discounts and staff/table totals", () => {
    const bill: ReportBill = {
      id: "b1", billNumber: "ACE-2026-000001", subtotalPaise: 12000, discountPaise: 1000,
      taxableTablePaise: 8000, taxableFoodPaise: 3000, cgstPaise: 870, sgstPaise: 870,
      totalPaise: 11700, isVoided: false, createdAt: new Date("2026-12-14T10:00:00+05:30"),
      session: { table: { id: "t1", name: "Table 1", type: "STANDARD" }, staff: { name: "Rahul" } },
      payments: [{ amountPaise: 6700, method: "CASH", status: "VERIFIED", createdAt: new Date() }, { amountPaise: 5000, method: "UPI", status: "VERIFIED", createdAt: new Date() }],
    };
    const result = dailyTotals([bill], [{ id: "s1", isVoided: false, startedAt: new Date("2026-12-14T09:00:00+05:30"), endedAt: new Date("2026-12-14T11:00:00+05:30") }]);
    expect(result.tableRevenuePaise).toBe(8000);
    expect(result.foodRevenuePaise).toBe(3000);
    expect(result.paymentSplit).toEqual({ CASH: 6700, UPI: 5000 });
    expect(result.discountsPaise).toBe(1000);
    expect(result.topTables[0].name).toBe("Table 1");
  });

  it("calculates 18% table and 5% food GST as CGST/SGST halves", () => {
    const gst = calculateGst(10000, 20000);
    expect(gst.tableCgstPaise).toBe(900);
    expect(gst.tableSgstPaise).toBe(900);
    expect(gst.foodCgstPaise).toBe(500);
    expect(gst.foodSgstPaise).toBe(500);
  });

  it("calculates counted minus expected day-close difference", () => {
    expect(dayCloseDifference(15000, 14850)).toBe(-150);
    expect(dayCloseDifference(15000, 15000)).toBe(0);
  });

  it("returns rule-based cards and exactly three actions", () => {
    const result = generateInsights({ hourlyRevenue: { 10: 100, 18: 500 }, creditOutPaise: 170000, creditLimitPaise: 200000, lowStockCount: 2, idleTableCount: 1 });
    expect(result.cards.some((card) => card.title === "Peak hour")).toBe(true);
    expect(result.cards.some((card) => card.title === "Credit risk")).toBe(true);
    expect(result.suggestedActions).toHaveLength(3);
  });

  it("isolates branches in report integration helpers", () => {
    expect(canAccessBranch(Role.STAFF, "branch-bhayandar", "branch-bhayandar")).toBe(true);
    expect(canAccessBranch(Role.STAFF, "branch-bhayandar", "branch-mira-road")).toBe(false);
  });
});
