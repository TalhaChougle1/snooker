import prisma from "./db";
import { writeAuditLog } from "./audit";
import { broadcastFoodOrder } from "./sse";

export type FoodOrderState = "NEW" | "PREPARING" | "READY" | "SERVED" | "CANCELLED";

const TRANSITIONS: Record<FoodOrderState, FoodOrderState[]> = {
  NEW: ["PREPARING", "CANCELLED"],
  PREPARING: ["READY", "CANCELLED"],
  READY: ["SERVED", "CANCELLED"],
  SERVED: [],
  CANCELLED: [],
};

export function canTransitionFoodOrder(from: FoodOrderState, to: FoodOrderState): boolean {
  return TRANSITIONS[from]?.includes(to) ?? false;
}

export async function transitionFoodOrder(orderId: string, to: FoodOrderState, actorId: string, cancellationReason?: string) {
  return prisma.$transaction(async (tx) => {
    const order = await tx.foodOrder.findUnique({
      where: { id: orderId },
      include: { lines: { include: { menuItem: { include: { recipe: true } } } } },
    });
    if (!order) throw new Error("Food order not found");
    const from = order.state as FoodOrderState;
    if (!canTransitionFoodOrder(from, to)) throw new Error(`Invalid transition ${from} -> ${to}`);
    if (to === "CANCELLED" && !cancellationReason?.trim()) throw new Error("Cancellation reason required");

    let stockDeducted = order.stockDeducted;

    if (to === "PREPARING" && !stockDeducted) {
      const totals = new Map<string, number>();
      for (const line of order.lines) {
        for (const recipe of line.menuItem.recipe) {
          totals.set(recipe.stockItemId, (totals.get(recipe.stockItemId) ?? 0) + recipe.quantityBase * line.quantity);
        }
      }
      for (const [stockItemId, quantityBase] of totals) {
        const stock = await tx.stockItem.findUnique({ where: { id: stockItemId } });
        if (!stock) throw new Error("Recipe stock item not found");
        if (stock.quantityBase < quantityBase) throw new Error(`Insufficient stock: ${stock.name}`);
      }
      for (const [stockItemId, quantityBase] of totals) {
        const stock = await tx.stockItem.findUnique({ where: { id: stockItemId } });
        if (!stock) throw new Error("Recipe stock item not found");
        const beforeQtyBase = stock.quantityBase;
        const afterQtyBase = beforeQtyBase - quantityBase;
        await tx.stockItem.update({ where: { id: stockItemId }, data: { quantityBase: afterQtyBase } });
        await tx.stockMovement.create({
          data: {
            branchId: order.branchId,
            stockItemId,
            type: "SALE_DEDUCTION",
            quantityBase: -quantityBase,
            beforeQtyBase,
            afterQtyBase,
            referenceId: order.id,
            note: `Food order ${order.id}`,
            createdBy: actorId,
          },
        });
      }
      stockDeducted = true;
      await writeAuditLog({ tx, actorId, action: "FOOD_STOCK_DEDUCTED", after: { orderId, stockDeducted: true } });
    }

    if (to === "CANCELLED" && stockDeducted) {
      const deductions = await tx.stockMovement.findMany({
        where: { referenceId: order.id, type: "SALE_DEDUCTION" },
      });
      for (const movement of deductions) {
        const existingRestore = await tx.stockMovement.findFirst({
          where: { referenceId: order.id, type: "CANCELLATION_RESTORE", stockItemId: movement.stockItemId },
        });
        if (existingRestore) continue;
        const stock = await tx.stockItem.findUnique({ where: { id: movement.stockItemId } });
        if (!stock) throw new Error("Stock item not found");
        const beforeQtyBase = stock.quantityBase;
        const restoreQty = Math.abs(movement.quantityBase);
        await tx.stockItem.update({ where: { id: stockItemIdRest(movement) }, data: { quantityBase: beforeQtyBase + restoreQty } });
        await tx.stockMovement.create({
          data: {
            branchId: order.branchId,
            stockItemId: movement.stockItemId,
            type: "CANCELLATION_RESTORE",
            quantityBase: restoreQty,
            beforeQtyBase,
            afterQtyBase: beforeQtyBase + restoreQty,
            referenceId: order.id,
            note: `Restored attributable stock for cancelled order ${order.id}`,
            createdBy: actorId,
          },
        });
      }
      stockDeducted = false;
      await writeAuditLog({ tx, actorId, action: "FOOD_STOCK_RESTORED", after: { orderId, stockDeducted: false } });
    }

    const now = new Date();
    const updated = await tx.foodOrder.update({
      where: { id: order.id },
      data: {
        state: to,
        stockDeducted,
        cancellationReason: to === "CANCELLED" ? cancellationReason?.trim() : null,
        cancelledAt: to === "CANCELLED" ? now : null,
        preparedAt: to === "PREPARING" ? now : order.preparedAt,
        readyAt: to === "READY" ? now : order.readyAt,
        servedAt: to === "SERVED" ? now : order.servedAt,
      },
      include: { lines: true },
    });
    await writeAuditLog({
      tx,
      actorId,
      action: to === "CANCELLED" ? "FOOD_ORDER_CANCELLED" : "FOOD_ORDER_STATE_CHANGED",
      before: { state: from },
      after: { state: to, cancellationReason: to === "CANCELLED" ? cancellationReason?.trim() : undefined },
    });
    broadcastFoodOrder({ orderId: updated.id, state: updated.state }, order.branchId);
    return updated;
  });
}

function stockItemIdRest(movement: { stockItemId: string }): string {
  return movement.stockItemId;
}
