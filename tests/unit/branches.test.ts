import { describe, expect, it } from "vitest";
import { Role } from "@prisma/client";
import { ALL_BRANCHES, canAccessBranch, canReadStaffRecord } from "@/lib/branches";

describe("branch authorization", () => {
  it("allows staff to access only their assigned branch", () => {
    expect(canAccessBranch(Role.STAFF, "branch-bhayandar", "branch-bhayandar")).toBe(true);
    expect(canAccessBranch(Role.STAFF, "branch-bhayandar", "branch-mira-road")).toBe(false);
  });

  it("allows Super Admin a selected branch or all branches", () => {
    expect(canAccessBranch(Role.SUPER_ADMIN, null, "branch-mira-road", "branch-mira-road")).toBe(true);
    expect(canAccessBranch(Role.SUPER_ADMIN, null, "branch-bhayandar", ALL_BRANCHES)).toBe(true);
  });

  it("does not allow unassigned roles to access a branch", () => {
    expect(canAccessBranch(Role.CUSTOMER, null, "branch-bhayandar")).toBe(false);
  });

  it("binds Kitchen and Staff to their assigned branch", () => {
    expect(canAccessBranch(Role.KITCHEN, "branch-bhayandar", "branch-bhayandar")).toBe(true);
    expect(canAccessBranch(Role.KITCHEN, "branch-bhayandar", "branch-mira-road")).toBe(false);
  });

  it("allows staff to read only their own staff record", () => {
    const staffA = { role: Role.STAFF, id: "staff-a", branchId: "branch-bhayandar" };
    expect(canReadStaffRecord(staffA, { id: "staff-a", branchId: "branch-bhayandar" })).toBe(true);
    expect(canReadStaffRecord(staffA, { id: "staff-b", branchId: "branch-bhayandar" })).toBe(false);
    expect(canReadStaffRecord(staffA, { id: "staff-a", branchId: "branch-mira-road" })).toBe(false);
  });
});
