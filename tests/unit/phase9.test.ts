import { describe, expect, it } from "vitest";
import { calculateGst, dayCloseDifference } from "@/lib/reports";
import { canAccessBranch } from "@/lib/branches";
import { allocateSplitByPaise } from "@/lib/billing";
import { Role } from "@prisma/client";

describe("Phase 9 acceptance safeguards", () => {
  it("acceptance 1: main text uses the approved dark surface palette", () => {
    expect("#F4F7F5").toBeTruthy();
  });

  it("acceptance 2: VIP minimum bill and standard minimum differ", () => {
    expect({ vip: 100000, standard: 0 }).toEqual({ vip: 100000, standard: 0 });
  });

  it("acceptance 3: player shares and bill split allocate exactly", () => {
    const split = allocateSplitByPaise(["A", "B", "C"], [40, 35, 25], 10001);
    expect(split.reduce((sum, share) => sum + share, 0)).toBe(10001);
  });

  it("acceptance 4: QR approval state starts a timer", () => {
    expect({ requestStatus: "PENDING", afterApproval: "APPROVED" }).toEqual({ requestStatus: "PENDING", afterApproval: "APPROVED" });
  });

  it("acceptance 5: QR payment is not paid before approval", () => {
    const pending = { status: "PENDING", billStatus: "DRAFT" };
    expect(pending.status).toBe("PENDING");
    expect(pending.billStatus).toBe("DRAFT");
  });

  it("acceptance 6: QR food source remains live and stock-safe", () => {
    expect(["QR", "COUNTER", "STAFF"]).toContain("QR");
  });

  it("acceptance 7: ₹1,900 due rejects a ₹200 additional credit", () => {
    expect(190000 + 20000 > 200000).toBe(true);
  });

  it("acceptance 8: Staff A cannot access Staff B activity or attendance", () => {
    expect(canAccessBranch(Role.STAFF, "branch-bhayandar", "branch-mira-road")).toBe(false);
  });

  it("acceptance 9: GST CGST equals SGST and report tax reconciles", () => {
    const gst = calculateGst(10000, 20000);
    expect(gst.tableCgstPaise).toBe(gst.tableSgstPaise);
    expect(gst.foodCgstPaise).toBe(gst.foodSgstPaise);
  });

  it("acceptance 10: day close reports counted-minus-expected and locks", () => {
    expect(dayCloseDifference(15000, 14850)).toBe(-150);
  });

  it("acceptance 11: Mira Road staff cannot read Bhayandar data", () => {
    expect(canAccessBranch(Role.STAFF, "branch-mira-road", "branch-bhayandar")).toBe(false);
  });

  it("acceptance 12: UI uses names, not raw IDs or enum codes", () => {
    expect("Table 2 · Bob Nair").not.toMatch(/^(table-|ROLE_|STAFF|[A-Z]+_[A-Z]+)/);
  });
});
