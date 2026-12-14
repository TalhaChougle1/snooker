CREATE TABLE "TableQrToken" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "branchId" TEXT NOT NULL,
  "tableId" TEXT NOT NULL,
  "tokenHash" TEXT NOT NULL,
  "nonce" TEXT NOT NULL,
  "activeAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "revokedAt" DATETIME,
  "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "TableQrToken_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "Branch"("id") ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT "TableQrToken_tableId_fkey" FOREIGN KEY ("tableId") REFERENCES "Table"("id") ON UPDATE CASCADE ON DELETE RESTRICT
);

CREATE TABLE "PublicStartRequest" (
  "id" TEXT NOT NOT NULL PRIMARY KEY,
  "branchId" TEXT NOT NULL,
  "tableId" TEXT NOT NULL,
  "sessionId" TEXT,
  "customerName" TEXT,
  "phone" TEXT,
  "billingMode" TEXT NOT NULL DEFAULT 'PER_MINUTE',
  "gameType" TEXT NOT NULL DEFAULT 'SINGLES',
  "bookedMinutes" INTEGER NOT NULL DEFAULT 60,
  "status" TEXT NOT NULL DEFAULT 'PENDING',
  "approvedById" TEXT,
  "approvedAt" DATETIME,
  "rejectedAt" DATETIME,
  "expiresAt" DATETIME NOT NULL,
  "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" DATETIME NOT NULL,
  CONSTRAINT "PublicStartRequest_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "Branch"("id") ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT "PublicStartRequest_tableId_fkey" FOREIGN KEY ("tableId") REFERENCES "Table"("id") ON UPDATE CASCADE ON DELETE RESTRICT
);

CREATE TABLE "QrPaymentRequest" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "branchId" TEXT NOT NULL,
  "tableId" TEXT NOT NULL,
  "sessionId" TEXT NOT NULL,
  "billId" TEXT NOT NULL,
  "submittedAmountPaise" INTEGER NOT NULL,
  "serverAmountPaise" INTEGER NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'PENDING',
  "providerRef" TEXT,
  "approvedById" TEXT,
  "approvedAt" DATETIME,
  "rejectedAt" DATETIME,
  "expiresAt" DATETIME NOT NULL,
  "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" DATETIME NOT NULL,
  CONSTRAINT "QrPaymentRequest_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "Branch"("id") ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT "QrPaymentRequest_tableId_fkey" FOREIGN KEY ("tableId") REFERENCES "Table"("id") ON UPDATE CASCADE ON DELETE RESTRICT
);

CREATE TABLE "QrActionAudit" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "branchId" TEXT NOT NULL,
  "tableId" TEXT NOT NULL,
  "action" TEXT NOT NULL,
  "entityId" TEXT,
  "ipAddress" TEXT,
  "userAgent" TEXT,
  "details" TEXT NOT NULL DEFAULT '{}',
  "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "QrActionAudit_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "Branch"("id") ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT "QrActionAudit_tableId_fkey" FOREIGN KEY ("tableId") REFERENCES "Table"("id") ON UPDATE CASCADE ON DELETE RESTRICT
);

CREATE UNIQUE INDEX "TableQrToken_tableId_key" ON "TableQrToken"("tableId");
CREATE UNIQUE INDEX "TableQrToken_tokenHash_key" ON "TableQrToken"("tokenHash");
CREATE UNIQUE INDEX "TableQrToken_nonce_key" ON "TableQrToken"("nonce");
CREATE INDEX "TableQrToken_branchId_idx" ON "TableQrToken"("branchId");
CREATE INDEX "TableQrToken_activeAt_idx" ON "TableQrToken"("activeAt");
CREATE INDEX "PublicStartRequest_branchId_status_idx" ON "PublicStartRequest"("branchId","status");
CREATE INDEX "PublicStartRequest_tableId_status_idx" ON "PublicStartRequest"("tableId","status");
CREATE INDEX "QrPaymentRequest_branchId_status_idx" ON "QrPaymentRequest"("branchId","status");
CREATE INDEX "QrPaymentRequest_tableId_status_idx" ON "QrPaymentRequest"("tableId","status");
CREATE INDEX "QrPaymentRequest_sessionId_idx" ON "QrPaymentRequest"("sessionId");
CREATE INDEX "QrActionAudit_branchId_action_idx" ON "QrActionAudit"("branchId","action");
CREATE INDEX "QrActionAudit_tableId_createdAt_idx" ON "QrActionAudit"("tableId","createdAt");
