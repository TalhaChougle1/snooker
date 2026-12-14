ALTER TABLE "User" ADD COLUMN "tagsJson" TEXT NOT NULL DEFAULT '[]';
ALTER TABLE "User" ADD COLUMN "notes" TEXT;
ALTER TABLE "User" ADD COLUMN "lastVisitAt" DATETIME;
ALTER TABLE "User" ADD COLUMN "totalVisits" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "User" ADD COLUMN "totalSpendPaise" INTEGER NOT NULL DEFAULT 0;

CREATE TABLE "Offer" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "branchId" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "kind" TEXT NOT NULL,
  "valuePaise" INTEGER NOT NULL DEFAULT 0,
  "percentage" INTEGER NOT NULL DEFAULT 0,
  "applicability" TEXT NOT NULL DEFAULT 'BOTH',
  "weekdaysJson" TEXT NOT NULL DEFAULT '[0,1,2,3,4,5,6]',
  "startTime" TEXT,
  "endTime" TEXT,
  "minTier" TEXT NOT NULL DEFAULT 'NONE',
  "usageLimit" INTEGER,
  "perCustomerLimit" INTEGER,
  "couponCode" TEXT,
  "validFrom" DATETIME NOT NULL,
  "validUntil" DATETIME NOT NULL,
  "isActive" BOOLEAN NOT NULL DEFAULT true,
  "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" DATETIME NOT NULL,
  CONSTRAINT "Offer_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "Branch"("id") ON UPDATE CASCADE ON DELETE RESTRICT
);

CREATE TABLE "OfferUsage" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "offerId" TEXT NOT NULL,
  "customerId" TEXT,
  "billId" TEXT,
  "usedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "OfferUsage_offerId_fkey" FOREIGN KEY ("offerId") REFERENCES "Offer"("id") ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT "OfferUsage_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "User"("id") ON UPDATE CASCADE ON DELETE SET NULL
);

CREATE TABLE "StampCardConfig" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "branchId" TEXT NOT NULL,
  "unlockCount" INTEGER NOT NULL DEFAULT 10,
  "rewardType" TEXT NOT NULL DEFAULT 'FREE_FRAME',
  "rewardValuePaise" INTEGER NOT NULL DEFAULT 0,
  "updatedAt" DATETIME NOT NULL,
  "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "StampCardConfig_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "Branch"("id") ON UPDATE CASCADE ON DELETE RESTRICT
);

CREATE TABLE "CustomerStampCard" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "branchId" TEXT NOT NULL,
  "customerId" TEXT NOT NULL,
  "stamps" INTEGER NOT NULL DEFAULT 0,
  "rewards" INTEGER NOT NULL DEFAULT 0,
  "redeemed" INTEGER NOT NULL DEFAULT 0,
  "updatedAt" DATETIME NOT NULL,
  "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "CustomerStampCard_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "Branch"("id") ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT "CustomerStampCard_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "User"("id") ON UPDATE CASCADE ON DELETE RESTRICT
);

CREATE TABLE "StampEvent" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "branchId" TEXT NOT NULL,
  "cardId" TEXT NOT NULL,
  "sessionId" TEXT NOT NULL,
  "stampsAdded" INTEGER NOT NULL,
  "kind" TEXT NOT NULL,
  "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "StampEvent_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "Branch"("id") ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT "StampEvent_cardId_fkey" FOREIGN KEY ("cardId") REFERENCES "CustomerStampCard"("id") ON UPDATE CASCADE ON DELETE RESTRICT
);

CREATE UNIQUE INDEX "Offer_branchId_couponCode_key" ON "Offer"("branchId","couponCode");
CREATE UNIQUE INDEX "StampCardConfig_branchId_key" ON "StampCardConfig"("branchId");
CREATE UNIQUE INDEX "CustomerStampCard_branchId_customerId_key" ON "CustomerStampCard"("branchId","customerId");
CREATE UNIQUE INDEX "StampEvent_sessionId_key" ON "StampEvent"("sessionId");
