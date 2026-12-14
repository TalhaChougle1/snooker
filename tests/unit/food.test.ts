import { describe, it, expect } from "vitest";
import { canTransitionFoodOrder } from "../../lib/food";
import prisma from "../../lib/db";

describe("Food order state machine", () => {
  it("allows New -> Preparing -> Ready -> Served", () => {
    expect(canTransitionFoodOrder("NEW", "PREPARING")).toBe(true);
    expect(canTransitionFoodOrder("PREPARING", "READY")).toBe(true);
    expect(canTransitionFoodOrder("READY", "SERVED")).toBe(true);
  });
  it("allows cancellation before Served and rejects terminal transitions", () => {
    expect(canTransitionFoodOrder("NEW", "CANCELLED")).toBe(true);
    expect(canTransitionFoodOrder("READY", "CANCELLED")).toBe(true);
    expect(canTransitionFoodOrder("SERVED", "CANCELLED")).toBe(false);
    expect(canTransitionFoodOrder("CANCELLED", "NEW")).toBe(false);
  });
  it("rejects backwards transitions", () => {
    expect(canTransitionFoodOrder("READY", "PREPARING")).toBe(false);
    expect(canTransitionFoodOrder("SERVED", "READY")).toBe(false);
  });
  it("deduction is atomic and insufficient stock prevents Preparing", async () => {
    const suffix = Date.now().toString();
    const branch = await prisma.branch.findUnique({ where: { id: "branch-bhayandar" } });
    expect(branch).not.toBeNull();
    const category = await prisma.menuCategory.create({ data: { branchId: branch!.id, name: `Atomic Test ${suffix}` } });
    const stock = await prisma.stockItem.create({ data: { branchId: branch!.id, name: `Atomic Stock ${suffix}`, unit: "g", quantityBase: 0 } });
    const menu = await prisma.menuItem.create({ data: { branchId: branch!.id, categoryId: category.id, name: `Atomic Item ${suffix}`, pricePaise: 1000 } });
    await prisma.menuItemStockRecipe.create({ data: { menuItemId: menu.id, stockItemId: stock.id, quantityBase: 10 } });
    const order = await prisma.foodOrder.create({ data: { branchId: branch!.id, createdBy: "test", lines: { create: [{ menuItemId: menu.id, nameSnapshot: menu.name, quantity: 1, unitPricePaise: 1000, lineTotalPaise: 1000 }] } } });
    await expect((await import("../../lib/food")).transitionFoodOrder(order.id, "PREPARING", "test")).rejects.toThrow(/Insufficient stock/);
    const unchanged = await prisma.stockItem.findUnique({ where: { id: stock.id } });
    expect(unchanged?.quantityBase).toBe(0);
    await prisma.foodOrder.delete({ where: { id: order.id } });
    await prisma.menuItem.delete({ where: { id: menu.id } });
    await prisma.stockItem.delete({ where: { id: stock.id } });
    await prisma.menuCategory.delete({ where: { id: category.id } });
  });
});
