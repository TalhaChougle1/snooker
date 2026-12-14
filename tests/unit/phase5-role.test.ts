import { describe, expect, it } from "vitest";
import { Role } from "@prisma/client";
import { canAccessBranch } from "@/lib/branches";

describe("Phase 5 role and branch isolation", () => {
  it("binds Staff to its branch for customer and stamp resources", () => {
    expect(canAccessBranch(Role.STAFF, "branch-bhayandar", "branch-bhayandar")).toBe(true);
    expect(canAccessBranch(Role.STAFF, "branch-bhayandar", "branch-mira-road")).toBe(false);
  });
  it("prevents Customer role from branch-level offer or stamp administration", () => {
    expect(canAccessBranch(Role.CUSTOMER, null, "branch-bhayandar")).toBe(false);
  });
  it("allows Super Admin to administer offers in selected branches", () => {
    expect(canAccessBranch(Role.SUPER_ADMIN, null, "branch-mira-road", "branch-mira-road")).toBe(true);
  });
});
