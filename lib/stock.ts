import prisma from "./db";
import { writeAuditLog } from "./audit";

export type StockMovementInput = {
  stockItemId: string;
  branchId: string;
  actorId: string;
  type: "PURCHASE" | "WASTAGE" | "ADJUSTMENT";
  quantityBase: number;
  reason: string;
  referenceId?: string;
};

export function calculateStockValuation(items: Array<{ quantityBase: number; costPaise: number }>): number {
  return items.reduce((total, item) => total + item.quantityBase * item.costPaise, 0);
}

export function getLowStockItems(items: Array<{ quantityBase: number; reorderLevel: number }>) {
  return items.filter((item) => item.quantityBase <= item.reorderLevel);
}

export async function applyStockMovement(input: StockMovementInput) {
  if (!input.reason.trim()) throw new Error("Reason is required");
  if (input.quantityBase === 0) throw new Error("Quantity must be non-zero");

  return prisma.$transaction(async (tx) => {
    const item = await tx.stockItem.findUnique({ where: { id: input.stockItemId } });
    if (!item) throw new Error("Stock item not found");
    if (item.branchId !== input.branchId) throw new Error("Stock item is outside the selected branch");

    const signedQuantity = input.type === "WASTAGE"
      ? -Math.abs(input.quantityBase)
      : input.type === "ADJUSTMENT"
        ? input.quantityBase
        : Math.abs(input.quantityBase);
    const beforeQtyBase = item.quantityBase;
    const afterQtyBase = beforeQtyBase + signedQuantity;
    if (afterQtyBase < 0) throw new Error("Insufficient stock for this movement");

    const updated = await tx.stockItem.update({
      where: { id: item.id },
      data: { quantityBase: afterQtyBase },
    });
    const movement = await tx.stockMovement.create({
      data: {
        branchId: input.branchId,
        stockItemId: item.id,
        type: input.type,
        quantityBase: signedQuantity,
        beforeQtyBase,
        afterQtyBase,
        referenceId: input.referenceId,
        note: input.reason.trim(),
        createdBy: input.actorId,
      },
    });
    await writeAuditLog({
      tx,
      actorId: input.actorId,
      branchId: input.branchId,
      action: input.type === "PURCHASE" ? "STOCK_PURCHASE" : input.type === "WASTAGE" ? "STOCK_WASTAGE" : "STOCK_ADJUSTMENT",
      before: { quantityBase: beforeQtyBase },
      after: { quantityBase: afterQtyBase, reason: input.reason.trim() },
    });
    return { item: updated, movement };
  });
}
