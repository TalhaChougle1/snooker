CREATE TABLE "DayClose" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "branchId" TEXT NOT NULL,
    "date" TEXT NOT NULL,
    "revision" INTEGER NOT NULL DEFAULT 1,
    "expectedCashPaise" INTEGER NOT NULL,
    "countedCashPaise" INTEGER NOT NULL,
    "differencePaise" INTEGER NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'CLOSED',
    "snapshotJson" TEXT NOT NULL,
    "closedById" TEXT NOT NULL,
    "closedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "DayClose_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "Branch" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "DayClose_closedById_fkey" FOREIGN KEY ("closedById") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "DayClose_branchId_date_revision_key" ON "DayClose"("branchId", "date", "revision");
CREATE INDEX "DayClose_branchId_date_idx" ON "DayClose"("branchId", "date");

CREATE TABLE "DayCloseReopen" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "branchId" TEXT NOT NULL,
    "dayCloseId" TEXT NOT NULL,
    "reason" TEXT NOT NULL,
    "reopenedById" TEXT NOT NULL,
    "reopenedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "DayCloseReopen_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "Branch" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "DayCloseReopen_dayCloseId_fkey" FOREIGN KEY ("dayCloseId") REFERENCES "DayClose" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "DayCloseReopen_reopenedById_fkey" FOREIGN KEY ("reopenedById") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE INDEX "DayCloseReopen_branchId_dayCloseId_idx" ON "DayCloseReopen"("branchId", "dayCloseId");
