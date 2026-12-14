import { describe, expect, it } from "vitest";
import { Role } from "@prisma/client";
import { applyStockMovement, calculateStockValuation, getLowStockItems } from "../../lib/stock";
import { canAccessBranch } from "../../lib/branches";
import prisma from "../../lib/db";

describe("Phase 6 inventory", () => {
  it("calculates stock valuation from quantity and cost", () => {
    expect(calculateStockValuation([
      { quantityBase: 10, costPaise: 250 },
      { quantityBase: 3, costPaise: 500 },
    ])).toBe(4000);
  });

  it("returns items at or below reorder level", () => {
    const low = getLowStockItems([
      { quantityBase: 40, reorderLevel: 100 },
      { quantityBase: 100, reorderLevel: 100 },
      { quantityBase: 101, reorderLevel: 100 },
    ]);
    expect(low).toHaveLength(2);
  });

  it("binds staff stock to their branch and protects Mira Road from Bhayandar staff", () => {
    expect(canAccessBranch(Role.STAFF, "branch-bhayandar", "branch-bhayandar")).toBe(true);
    expect(canAccessBranch(Role.STAFF, "branch-bhayandar", "branch-mira-road")).toBe(false);
  });

  it("allows Super Admin inventory access across branches", () => {
    expect(canAccessBranch(Role.SUPER_ADMIN, null, "branch-mira-road", "branch-mira-road")).toBe(true);
  });

  it("records purchase movement with before and after quantities atomically", async () => {
    const branch = await prisma.branch.findUnique({ where: { id: "branch-bhayandar" } });
    const actor = await prisma.user.findFirst({ where: { role: Role.SUPER_ADMIN } });
    expect(branch).not.toBeNull();
    expect(actor).not.toBeNull();
    const suffix = Date.now().toString();
    const item = await prisma.stockItem.create({
      data: { branchId: branch!.id, name: `Movement Test ${suffix}`, unit: "pcs", quantityBase: 10, reorderLevel: 5, costPaise: 100 },
    });
    const result = await applyStockMovement({
      stockItemId: item.id,
      branchId: branch!.id,
      actorId: actor!.id,
      type: "PURCHASE",
      quantityBase: 7,
      reason: "Unit test purchase",
    });
    expect(result.movement.beforeQtyBase).toBe(10);
    expect(result.movement.afterQtyBase).toBe(17);
    expect(result.movement.quantityBase).toBe(7);
    await prisma.stockMovement.deleteMany({ where: { stockItemId: item.id } });
    await prisma.auditLog.deleteMany({ where: { actorId: actor!.id, action: "STOCK_PURCHASE" } });
    await prisma.stockItem.delete({ where: { id: item.id } });
  });
});
