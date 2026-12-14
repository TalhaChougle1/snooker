ALTER TABLE "TableSession" ADD COLUMN "branchId" TEXT;
ALTER TABLE "Bill" ADD COLUMN "billNumber" TEXT NOT NULL DEFAULT '';
ALTER TABLE "Bill" ADD COLUMN "status" TEXT NOT NULL DEFAULT 'DRAFT';
ALTER TABLE "Bill" ADD COLUMN "taxableTablePaise" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "Bill" ADD COLUMN "taxableFoodPaise" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "Bill" ADD COLUMN "cgstPaise" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "Bill" ADD COLUMN "sgstPaise" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "Bill" ADD COLUMN "roundOffPaise" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "Bill" ADD COLUMN "minimumBillApplied" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "Bill" ADD COLUMN "clubSnapshotJson" TEXT NOT NULL DEFAULT '{}';
ALTER TABLE "Bill" ADD COLUMN "rateSnapshotJson" TEXT NOT NULL DEFAULT '{}';

ALTER TABLE "BillLineItem" ADD COLUMN "taxablePaise" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "BillLineItem" ADD COLUMN "gstPct" INTEGER NOT NULL DEFAULT 18;
ALTER TABLE "BillLineItem" ADD COLUMN "cgstPaise" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "BillLineItem" ADD COLUMN "sgstPaise" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "BillLineItem" ADD COLUMN "hsnSac" TEXT;

ALTER TABLE "Payment" ADD COLUMN "gstBasePaise" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "Payment" ADD COLUMN "cgstPaise" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "Payment" ADD COLUMN "sgstPaise" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "Payment" ADD COLUMN "status" TEXT NOT NULL DEFAULT 'VERIFIED';
ALTER TABLE "Payment" ADD COLUMN "approvalState" TEXT NOT NULL DEFAULT 'APPROVED';

CREATE TABLE "SessionPlayer" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "sessionId" TEXT NOT NULL,
  "customerId" TEXT,
  "displayName" TEXT NOT NULL,
  "phone" TEXT,
  "membershipSnapshot" TEXT NOT NULL DEFAULT '{}',
  "joinAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "leaveAt" DATETIME,
  "billSharePct" INTEGER,
  CONSTRAINT "SessionPlayer_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "TableSession"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE "SessionSplit" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "sessionId" TEXT NOT NULL,
  "mode" TEXT NOT NULL,
  "playerId" TEXT NOT NOT NULL,
  "playerLabel" TEXT NOT NULL,
  "customerId" TEXT,
  "sharePct" INTEGER NOT NULL,
  "sharePaise" INTEGER NOT NULL,
  "payerRole" TEXT NOT NULL DEFAULT 'SHARED',
  "immutable" BOOLEAN NOT NULL DEFAULT false,
  CONSTRAINT "SessionSplit_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "TableSession"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE "BillNumberSequence" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "branchId" TEXT NOT NULL,
  "fiscalYear" INTEGER NOT NULL,
  "lastNumber" INTEGER NOT NULL DEFAULT 0,
  "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" DATETIME NOT NULL
);

CREATE TABLE "BillCorrection" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "branchId" TEXT,
  "originalBillId" TEXT NOT NULL,
  "creditNoteNo" TEXT NOT NULL,
  "amountPaise" INTEGER NOT NULL,
  "reason" TEXT NOT NULL,
  "staffId" TEXT NOT NOT NULL,
  "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "BillCorrection_originalBillId_fkey" FOREIGN KEY ("originalBillId") REFERENCES "Bill"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "Bill_billNumber_key" ON "Bill"("billNumber");
CREATE UNIQUE INDEX "SessionPlayer_sessionId_customerId_key" ON "SessionPlayer"("sessionId","customerId");
CREATE UNIQUE INDEX "SessionSplit_sessionId_playerId_key" ON "SessionSplit"("sessionId","playerId");
CREATE UNIQUE INDEX "BillNumberSequence_branchId_fiscalYear_key" ON "BillNumberSequence"("branchId","fiscalYear");
CREATE UNIQUE INDEX "BillCorrection_creditNoteNo_key" ON "BillCorrection"("creditNoteNo");
