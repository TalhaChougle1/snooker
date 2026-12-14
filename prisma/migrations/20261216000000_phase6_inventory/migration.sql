CREATE TABLE "Supplier" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "branchId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "phone" TEXT,
    "email" TEXT,
    "address" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Supplier_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "Branch" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "Supplier_branchId_name_key" ON "Supplier"("branchId", "name");
CREATE INDEX "Supplier_branchId_idx" ON "Supplier"("branchId");

ALTER TABLE "StockItem" ADD COLUMN "supplierId" TEXT;
CREATE INDEX "StockItem_supplierId_idx" ON "StockItem"("supplierId");
