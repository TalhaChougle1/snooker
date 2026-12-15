-- CreateTable
CREATE TABLE "Branch" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "address" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "ClubProfile" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "branchId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "address" TEXT,
    "phone" TEXT,
    "gstin" TEXT,
    "logoPath" TEXT,
    "brandAccent" TEXT NOT NULL DEFAULT '#16A06A',
    "invoiceFooter" TEXT,
    "gstTablePct" INTEGER NOT NULL DEFAULT 18,
    "gstFoodPct" INTEGER NOT NULL DEFAULT 5,
    "taxMode" TEXT NOT NULL DEFAULT 'TAX_EXCLUSIVE',
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "ClubProfile_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "Branch" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "User" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "email" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "phone" TEXT,
    "tagsJson" TEXT NOT NULL DEFAULT '[]',
    "notes" TEXT,
    "lastVisitAt" DATETIME,
    "totalVisits" INTEGER NOT NULL DEFAULT 0,
    "totalSpendPaise" INTEGER NOT NULL DEFAULT 0,
    "role" TEXT NOT NULL,
    "branchId" TEXT,
    "passwordHash" TEXT NOT NULL,
    "creditPasswordHash" TEXT,
    "creditLockedUntil" DATETIME,
    "wrongCreditAttempts" INTEGER NOT NULL DEFAULT 0,
    "noDiscount" BOOLEAN NOT NULL DEFAULT false,
    "disabledAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "User_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "Branch" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "StaffProfile" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "branchId" TEXT NOT NULL,
    "role" TEXT NOT NULL,
    "baseSalaryPaise" INTEGER NOT NULL DEFAULT 0,
    "pinHash" TEXT,
    "backgroundIntensity" TEXT NOT NULL DEFAULT 'SUBTLE',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "StaffProfile_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "StaffProfile_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "Branch" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "AttendanceEntry" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "branchId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "date" DATETIME NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'PRESENT',
    "checkInAt" DATETIME,
    "checkOutAt" DATETIME,
    "workedMinutes" INTEGER NOT NULL DEFAULT 0,
    "isLate" BOOLEAN NOT NULL DEFAULT false,
    "isEarlyLeave" BOOLEAN NOT NULL DEFAULT false,
    "leaveMarked" BOOLEAN NOT NULL DEFAULT false,
    "pinVerified" BOOLEAN NOT NULL DEFAULT false,
    "notes" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "AttendanceEntry_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "Branch" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "AttendanceEntry_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "LeaveEntry" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "branchId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "date" DATETIME NOT NULL,
    "reason" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "LeaveEntry_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "Branch" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "LeaveEntry_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "SalaryRun" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "branchId" TEXT NOT NULL,
    "month" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'DRAFT',
    "createdById" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "finalizedAt" DATETIME,
    CONSTRAINT "SalaryRun_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "Branch" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "SalaryRun_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "SalarySlip" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "runId" TEXT NOT NULL,
    "branchId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "baseSalaryPaise" INTEGER NOT NULL,
    "attendancePayPaise" INTEGER NOT NULL,
    "workedMinutes" INTEGER NOT NULL DEFAULT 0,
    "advancesPaise" INTEGER NOT NULL DEFAULT 0,
    "deductionsPaise" INTEGER NOT NULL DEFAULT 0,
    "incentivesPaise" INTEGER NOT NULL DEFAULT 0,
    "netPayPaise" INTEGER NOT NULL,
    "paidAt" DATETIME,
    "paidById" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "SalarySlip_runId_fkey" FOREIGN KEY ("runId") REFERENCES "SalaryRun" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "SalarySlip_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "Branch" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "SalarySlip_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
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

-- CreateTable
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

-- CreateTable
CREATE TABLE "AppSession" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "token" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastActiveAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expiresAt" DATETIME NOT NULL,
    "ipAddress" TEXT,
    "userAgent" TEXT,
    CONSTRAINT "AppSession_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Table" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "branchId" TEXT,
    "number" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "type" TEXT NOT NULL DEFAULT 'STANDARD',
    "code" TEXT NOT NULL,
    "qrTokenId" TEXT,
    "lightDeviceId" TEXT,
    "minimumBillPaise" INTEGER NOT NULL DEFAULT 0,
    "vipAdvancePct" INTEGER NOT NULL DEFAULT 100,
    "maintenanceReason" TEXT,
    "status" TEXT NOT NULL DEFAULT 'FREE',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Table_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "Branch" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "TableQrToken" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "branchId" TEXT NOT NULL,
    "tableId" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "nonce" TEXT NOT NULL,
    "activeAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "revokedAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "TableQrToken_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "Branch" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "TableQrToken_tableId_fkey" FOREIGN KEY ("tableId") REFERENCES "Table" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "PublicStartRequest" (
    "id" TEXT NOT NULL PRIMARY KEY,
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
    CONSTRAINT "PublicStartRequest_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "Branch" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "PublicStartRequest_tableId_fkey" FOREIGN KEY ("tableId") REFERENCES "Table" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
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
    CONSTRAINT "QrPaymentRequest_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "Branch" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "QrPaymentRequest_tableId_fkey" FOREIGN KEY ("tableId") REFERENCES "Table" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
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
    CONSTRAINT "QrActionAudit_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "Branch" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "QrActionAudit_tableId_fkey" FOREIGN KEY ("tableId") REFERENCES "Table" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "TableSession" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "branchId" TEXT,
    "tableId" TEXT NOT NULL,
    "customerId" TEXT,
    "staffId" TEXT NOT NULL,
    "billingMode" TEXT NOT NULL,
    "gameType" TEXT NOT NULL,
    "rateSnapshotId" TEXT NOT NULL,
    "bookedMinutes" INTEGER,
    "frameCount" INTEGER NOT NULL DEFAULT 1,
    "startedAt" DATETIME NOT NULL,
    "pausedAt" DATETIME,
    "resumedAt" DATETIME,
    "endedAt" DATETIME,
    "timeOverAt" DATETIME,
    "totalPausedMs" INTEGER NOT NULL DEFAULT 0,
    "noDiscount" BOOLEAN NOT NULL DEFAULT false,
    "isVoided" BOOLEAN NOT NULL DEFAULT false,
    "voidedBy" TEXT,
    "voidedAt" DATETIME,
    "voidReason" TEXT,
    "bookingId" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "TableSession_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "Branch" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "TableSession_tableId_fkey" FOREIGN KEY ("tableId") REFERENCES "Table" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "TableSession_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "User" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "TableSession_staffId_fkey" FOREIGN KEY ("staffId") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "TableSession_rateSnapshotId_fkey" FOREIGN KEY ("rateSnapshotId") REFERENCES "RateSnapshot" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "TableSession_bookingId_fkey" FOREIGN KEY ("bookingId") REFERENCES "Booking" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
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
    CONSTRAINT "SessionPlayer_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "TableSession" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "SessionSplit" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "sessionId" TEXT NOT NULL,
    "mode" TEXT NOT NULL,
    "playerId" TEXT NOT NULL,
    "playerLabel" TEXT NOT NULL,
    "customerId" TEXT,
    "sharePct" INTEGER NOT NULL,
    "sharePaise" INTEGER NOT NULL,
    "payerRole" TEXT NOT NULL DEFAULT 'SHARED',
    "immutable" BOOLEAN NOT NULL DEFAULT false,
    CONSTRAINT "SessionSplit_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "TableSession" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "SessionExtension" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "sessionId" TEXT NOT NULL,
    "addedMinutes" INTEGER NOT NULL,
    "approvedBy" TEXT NOT NULL,
    "paymentMethod" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "SessionExtension_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "TableSession" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "RateConfig" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "branchId" TEXT,
    "tableType" TEXT NOT NULL DEFAULT 'STANDARD',
    "frameRateSingles" INTEGER NOT NULL,
    "frameRateDoubles" INTEGER NOT NULL,
    "happyFrameSingles" INTEGER NOT NULL,
    "happyFrameDoubles" INTEGER NOT NULL,
    "minuteRateSingles" INTEGER NOT NULL,
    "minuteRateDoubles" INTEGER NOT NULL,
    "happyMinuteSingles" INTEGER NOT NULL,
    "happyMinuteDoubles" INTEGER NOT NULL,
    "hourRateSingles" INTEGER NOT NULL,
    "hourRateDoubles" INTEGER NOT NULL,
    "happyHourSingles" INTEGER NOT NULL,
    "happyHourDoubles" INTEGER NOT NULL,
    "frameDurationMinutes" INTEGER NOT NULL DEFAULT 35,
    "happyStartHour" INTEGER NOT NULL DEFAULT 10,
    "happyStartMinute" INTEGER NOT NULL DEFAULT 0,
    "happyEndHour" INTEGER NOT NULL DEFAULT 16,
    "happyEndMinute" INTEGER NOT NULL DEFAULT 0,
    "gracePeriodMinutes" INTEGER NOT NULL DEFAULT 2,
    "creditLimitPaise" INTEGER NOT NULL DEFAULT 200000,
    "defaultAdvancePct" INTEGER NOT NULL DEFAULT 50,
    "isActive" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdBy" TEXT NOT NULL,
    CONSTRAINT "RateConfig_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "Branch" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "RateSnapshot" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "rateConfigId" TEXT NOT NULL,
    "frameRateSingles" INTEGER NOT NULL,
    "frameRateDoubles" INTEGER NOT NULL,
    "happyFrameSingles" INTEGER NOT NULL,
    "happyFrameDoubles" INTEGER NOT NULL,
    "minuteRateSingles" INTEGER NOT NULL,
    "minuteRateDoubles" INTEGER NOT NULL,
    "happyMinuteSingles" INTEGER NOT NULL,
    "happyMinuteDoubles" INTEGER NOT NULL,
    "hourRateSingles" INTEGER NOT NULL,
    "hourRateDoubles" INTEGER NOT NULL,
    "happyHourSingles" INTEGER NOT NULL,
    "happyHourDoubles" INTEGER NOT NULL,
    "frameDurationMinutes" INTEGER NOT NULL,
    "happyStartHour" INTEGER NOT NULL,
    "happyStartMinute" INTEGER NOT NULL,
    "happyEndHour" INTEGER NOT NULL,
    "happyEndMinute" INTEGER NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateTable
CREATE TABLE "Bill" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "branchId" TEXT,
    "sessionId" TEXT NOT NULL,
    "billNumber" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'DRAFT',
    "subtotalPaise" INTEGER NOT NULL,
    "discountPaise" INTEGER NOT NULL DEFAULT 0,
    "taxableTablePaise" INTEGER NOT NULL DEFAULT 0,
    "taxableFoodPaise" INTEGER NOT NULL DEFAULT 0,
    "cgstPaise" INTEGER NOT NULL DEFAULT 0,
    "sgstPaise" INTEGER NOT NULL DEFAULT 0,
    "roundOffPaise" INTEGER NOT NULL DEFAULT 0,
    "minimumBillApplied" BOOLEAN NOT NULL DEFAULT false,
    "clubSnapshotJson" TEXT NOT NULL DEFAULT '{}',
    "rateSnapshotJson" TEXT NOT NULL DEFAULT '{}',
    "totalPaise" INTEGER NOT NULL,
    "isVoided" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "finalizedAt" DATETIME,
    CONSTRAINT "Bill_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "Branch" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "Bill_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "TableSession" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "BillLineItem" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "billId" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "periodStart" DATETIME,
    "periodEnd" DATETIME,
    "amountPaise" INTEGER NOT NULL,
    "isDiscount" BOOLEAN NOT NULL DEFAULT false,
    "taxablePaise" INTEGER NOT NULL DEFAULT 0,
    "gstPct" INTEGER NOT NULL DEFAULT 18,
    "cgstPaise" INTEGER NOT NULL DEFAULT 0,
    "sgstPaise" INTEGER NOT NULL DEFAULT 0,
    "hsnSac" TEXT,
    CONSTRAINT "BillLineItem_billId_fkey" FOREIGN KEY ("billId") REFERENCES "Bill" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "BillSplit" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "billId" TEXT NOT NULL,
    "customerId" TEXT,
    "playerLabel" TEXT NOT NULL,
    "ratioPct" INTEGER NOT NULL,
    "amountPaise" INTEGER NOT NULL,
    CONSTRAINT "BillSplit_billId_fkey" FOREIGN KEY ("billId") REFERENCES "Bill" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Payment" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "branchId" TEXT,
    "billId" TEXT NOT NULL,
    "method" TEXT NOT NULL,
    "amountPaise" INTEGER NOT NULL,
    "gstBasePaise" INTEGER NOT NULL DEFAULT 0,
    "cgstPaise" INTEGER NOT NULL DEFAULT 0,
    "sgstPaise" INTEGER NOT NULL DEFAULT 0,
    "status" TEXT NOT NULL DEFAULT 'VERIFIED',
    "approvalState" TEXT NOT NULL DEFAULT 'APPROVED',
    "providerRef" TEXT,
    "verifiedAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Payment_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "Branch" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "Payment_billId_fkey" FOREIGN KEY ("billId") REFERENCES "Bill" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "BillNumberSequence" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "branchId" TEXT NOT NULL,
    "fiscalYear" INTEGER NOT NULL,
    "lastNumber" INTEGER NOT NULL DEFAULT 0,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "BillCorrection" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "branchId" TEXT,
    "originalBillId" TEXT NOT NULL,
    "creditNoteNo" TEXT NOT NULL,
    "amountPaise" INTEGER NOT NULL,
    "reason" TEXT NOT NULL,
    "staffId" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "BillCorrection_originalBillId_fkey" FOREIGN KEY ("originalBillId") REFERENCES "Bill" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "CreditEntry" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "customerId" TEXT NOT NULL,
    "staffId" TEXT NOT NULL,
    "sessionId" TEXT,
    "amountPaise" INTEGER NOT NULL,
    "reason" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "runningBalancePaise" INTEGER NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "reversedById" TEXT,
    CONSTRAINT "CreditEntry_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "CreditEntry_staffId_fkey" FOREIGN KEY ("staffId") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Membership" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "tier" TEXT NOT NULL,
    "startDate" DATETIME NOT NULL,
    "endDate" DATETIME NOT NULL,
    "freePlayUsedMins" INTEGER NOT NULL DEFAULT 0,
    "guestPassesUsed" INTEGER NOT NULL DEFAULT 0,
    "lateCancellations" INTEGER NOT NULL DEFAULT 0,
    "loyaltyPoints" INTEGER NOT NULL DEFAULT 0,
    "autoRenew" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Membership_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "MembershipConfig" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "tier" TEXT NOT NULL,
    "monthlyFeePaise" INTEGER NOT NULL,
    "tableDiscountPct" INTEGER NOT NULL,
    "bookingWindowDays" INTEGER NOT NULL,
    "priorityPeak" BOOLEAN NOT NULL,
    "freePlayMinutes" INTEGER NOT NULL,
    "guestPasses" INTEGER NOT NULL,
    "advancePct" INTEGER NOT NULL,
    "freeLateCancel" INTEGER NOT NULL,
    "loyaltyMultiplierX10" INTEGER NOT NULL,
    "updatedAt" DATETIME NOT NULL,
    "updatedBy" TEXT NOT NULL
);

-- CreateTable
CREATE TABLE "Booking" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "branchId" TEXT,
    "tableId" TEXT NOT NULL,
    "customerId" TEXT NOT NULL,
    "createdByStaff" TEXT,
    "slotStart" DATETIME NOT NULL,
    "slotEnd" DATETIME NOT NULL,
    "billingMode" TEXT NOT NULL,
    "gameType" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'CONFIRMED',
    "advancePaise" INTEGER NOT NULL,
    "advancePaid" BOOLEAN NOT NULL DEFAULT false,
    "advancePaymentId" TEXT,
    "cancelledAt" DATETIME,
    "cancelReason" TEXT,
    "refundPaise" INTEGER,
    "refundedAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Booking_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "Branch" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "Booking_tableId_fkey" FOREIGN KEY ("tableId") REFERENCES "Table" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "Booking_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "Booking_createdByStaff_fkey" FOREIGN KEY ("createdByStaff") REFERENCES "User" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "AuditLog" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "branchId" TEXT,
    "actorId" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "sessionId" TEXT,
    "ipAddress" TEXT,
    "userAgent" TEXT,
    "before" TEXT,
    "after" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "AuditLog_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "Branch" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "AuditLog_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "AuditLog_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "TableSession" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Alert" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "type" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "relatedId" TEXT,
    "userId" TEXT,
    "acknowledgedBy" TEXT,
    "acknowledgedAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Alert_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "MenuCategory" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "branchId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "MenuCategory_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "Branch" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "MenuItem" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "branchId" TEXT NOT NULL,
    "categoryId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "photoPath" TEXT,
    "pricePaise" INTEGER NOT NULL,
    "isAvailable" BOOLEAN NOT NULL DEFAULT true,
    "vipOnly" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "MenuItem_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "Branch" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "MenuItem_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "MenuCategory" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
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

-- CreateTable
CREATE TABLE "StockItem" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "branchId" TEXT NOT NULL,
    "supplierId" TEXT,
    "name" TEXT NOT NULL,
    "unit" TEXT NOT NULL,
    "quantityBase" INTEGER NOT NULL DEFAULT 0,
    "reorderLevel" INTEGER NOT NULL DEFAULT 0,
    "costPaise" INTEGER NOT NULL DEFAULT 0,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "StockItem_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "Branch" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "StockItem_supplierId_fkey" FOREIGN KEY ("supplierId") REFERENCES "Supplier" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "MenuItemStockRecipe" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "menuItemId" TEXT NOT NULL,
    "stockItemId" TEXT NOT NULL,
    "quantityBase" INTEGER NOT NULL,
    CONSTRAINT "MenuItemStockRecipe_menuItemId_fkey" FOREIGN KEY ("menuItemId") REFERENCES "MenuItem" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "MenuItemStockRecipe_stockItemId_fkey" FOREIGN KEY ("stockItemId") REFERENCES "StockItem" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "StockMovement" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "branchId" TEXT NOT NULL,
    "stockItemId" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "quantityBase" INTEGER NOT NULL,
    "beforeQtyBase" INTEGER NOT NULL,
    "afterQtyBase" INTEGER NOT NULL,
    "referenceId" TEXT,
    "note" TEXT,
    "createdBy" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "StockMovement_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "Branch" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "StockMovement_stockItemId_fkey" FOREIGN KEY ("stockItemId") REFERENCES "StockItem" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "FoodOrder" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "branchId" TEXT NOT NULL,
    "sessionId" TEXT,
    "tableId" TEXT,
    "billId" TEXT,
    "state" TEXT NOT NULL DEFAULT 'NEW',
    "source" TEXT NOT NULL DEFAULT 'COUNTER',
    "customerName" TEXT,
    "note" TEXT,
    "cancellationReason" TEXT,
    "stockDeducted" BOOLEAN NOT NULL DEFAULT false,
    "createdBy" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    "preparedAt" DATETIME,
    "readyAt" DATETIME,
    "servedAt" DATETIME,
    "cancelledAt" DATETIME,
    CONSTRAINT "FoodOrder_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "Branch" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "FoodOrder_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "TableSession" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "FoodOrder_billId_fkey" FOREIGN KEY ("billId") REFERENCES "Bill" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "FoodOrderLine" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "orderId" TEXT NOT NULL,
    "menuItemId" TEXT NOT NULL,
    "nameSnapshot" TEXT NOT NULL,
    "quantity" INTEGER NOT NULL,
    "unitPricePaise" INTEGER NOT NULL,
    "lineTotalPaise" INTEGER NOT NULL,
    CONSTRAINT "FoodOrderLine_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "FoodOrder" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "FoodOrderLine_menuItemId_fkey" FOREIGN KEY ("menuItemId") REFERENCES "MenuItem" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Kot" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "branchId" TEXT NOT NULL,
    "orderId" TEXT NOT NULL,
    "kotNumber" TEXT NOT NULL,
    "printedAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Kot_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "Branch" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "Kot_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "FoodOrder" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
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
    CONSTRAINT "Offer_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "Branch" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "OfferUsage" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "offerId" TEXT NOT NULL,
    "customerId" TEXT,
    "billId" TEXT,
    "usedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "OfferUsage_offerId_fkey" FOREIGN KEY ("offerId") REFERENCES "Offer" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "OfferUsage_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "User" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "StampCardConfig" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "branchId" TEXT NOT NULL,
    "unlockCount" INTEGER NOT NULL DEFAULT 10,
    "rewardType" TEXT NOT NULL DEFAULT 'FREE_FRAME',
    "rewardValuePaise" INTEGER NOT NULL DEFAULT 0,
    "updatedAt" DATETIME NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "StampCardConfig_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "Branch" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "CustomerStampCard" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "branchId" TEXT NOT NULL,
    "customerId" TEXT NOT NULL,
    "stamps" INTEGER NOT NULL DEFAULT 0,
    "rewards" INTEGER NOT NULL DEFAULT 0,
    "redeemed" INTEGER NOT NULL DEFAULT 0,
    "updatedAt" DATETIME NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "CustomerStampCard_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "Branch" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "CustomerStampCard_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "StampEvent" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "branchId" TEXT NOT NULL,
    "cardId" TEXT NOT NULL,
    "sessionId" TEXT NOT NULL,
    "stampsAdded" INTEGER NOT NULL,
    "kind" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "StampEvent_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "Branch" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "StampEvent_cardId_fkey" FOREIGN KEY ("cardId") REFERENCES "CustomerStampCard" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateIndex
CREATE UNIQUE INDEX "Branch_code_key" ON "Branch"("code");

-- CreateIndex
CREATE UNIQUE INDEX "ClubProfile_branchId_key" ON "ClubProfile"("branchId");

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");

-- CreateIndex
CREATE INDEX "User_role_idx" ON "User"("role");

-- CreateIndex
CREATE INDEX "User_branchId_idx" ON "User"("branchId");

-- CreateIndex
CREATE UNIQUE INDEX "StaffProfile_userId_key" ON "StaffProfile"("userId");

-- CreateIndex
CREATE INDEX "StaffProfile_branchId_idx" ON "StaffProfile"("branchId");

-- CreateIndex
CREATE INDEX "StaffProfile_role_idx" ON "StaffProfile"("role");

-- CreateIndex
CREATE INDEX "AttendanceEntry_branchId_date_idx" ON "AttendanceEntry"("branchId", "date");

-- CreateIndex
CREATE INDEX "AttendanceEntry_userId_date_idx" ON "AttendanceEntry"("userId", "date");

-- CreateIndex
CREATE UNIQUE INDEX "AttendanceEntry_branchId_userId_date_key" ON "AttendanceEntry"("branchId", "userId", "date");

-- CreateIndex
CREATE INDEX "LeaveEntry_branchId_date_idx" ON "LeaveEntry"("branchId", "date");

-- CreateIndex
CREATE INDEX "LeaveEntry_userId_date_idx" ON "LeaveEntry"("userId", "date");

-- CreateIndex
CREATE UNIQUE INDEX "LeaveEntry_branchId_userId_date_key" ON "LeaveEntry"("branchId", "userId", "date");

-- CreateIndex
CREATE INDEX "SalaryRun_month_idx" ON "SalaryRun"("month");

-- CreateIndex
CREATE UNIQUE INDEX "SalaryRun_branchId_month_key" ON "SalaryRun"("branchId", "month");

-- CreateIndex
CREATE INDEX "SalarySlip_branchId_userId_idx" ON "SalarySlip"("branchId", "userId");

-- CreateIndex
CREATE UNIQUE INDEX "SalarySlip_runId_userId_key" ON "SalarySlip"("runId", "userId");

-- CreateIndex
CREATE INDEX "DayClose_branchId_date_idx" ON "DayClose"("branchId", "date");

-- CreateIndex
CREATE UNIQUE INDEX "DayClose_branchId_date_revision_key" ON "DayClose"("branchId", "date", "revision");

-- CreateIndex
CREATE INDEX "DayCloseReopen_branchId_dayCloseId_idx" ON "DayCloseReopen"("branchId", "dayCloseId");

-- CreateIndex
CREATE UNIQUE INDEX "AppSession_token_key" ON "AppSession"("token");

-- CreateIndex
CREATE INDEX "AppSession_token_idx" ON "AppSession"("token");

-- CreateIndex
CREATE INDEX "AppSession_userId_idx" ON "AppSession"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "Table_qrTokenId_key" ON "Table"("qrTokenId");

-- CreateIndex
CREATE INDEX "Table_branchId_idx" ON "Table"("branchId");

-- CreateIndex
CREATE UNIQUE INDEX "Table_branchId_number_key" ON "Table"("branchId", "number");

-- CreateIndex
CREATE UNIQUE INDEX "Table_branchId_code_key" ON "Table"("branchId", "code");

-- CreateIndex
CREATE UNIQUE INDEX "TableQrToken_tableId_key" ON "TableQrToken"("tableId");

-- CreateIndex
CREATE UNIQUE INDEX "TableQrToken_tokenHash_key" ON "TableQrToken"("tokenHash");

-- CreateIndex
CREATE UNIQUE INDEX "TableQrToken_nonce_key" ON "TableQrToken"("nonce");

-- CreateIndex
CREATE INDEX "TableQrToken_branchId_idx" ON "TableQrToken"("branchId");

-- CreateIndex
CREATE INDEX "TableQrToken_activeAt_idx" ON "TableQrToken"("activeAt");

-- CreateIndex
CREATE INDEX "PublicStartRequest_branchId_status_idx" ON "PublicStartRequest"("branchId", "status");

-- CreateIndex
CREATE INDEX "PublicStartRequest_tableId_status_idx" ON "PublicStartRequest"("tableId", "status");

-- CreateIndex
CREATE INDEX "QrPaymentRequest_branchId_status_idx" ON "QrPaymentRequest"("branchId", "status");

-- CreateIndex
CREATE INDEX "QrPaymentRequest_tableId_status_idx" ON "QrPaymentRequest"("tableId", "status");

-- CreateIndex
CREATE INDEX "QrPaymentRequest_sessionId_idx" ON "QrPaymentRequest"("sessionId");

-- CreateIndex
CREATE INDEX "QrActionAudit_branchId_action_idx" ON "QrActionAudit"("branchId", "action");

-- CreateIndex
CREATE INDEX "QrActionAudit_tableId_createdAt_idx" ON "QrActionAudit"("tableId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "TableSession_bookingId_key" ON "TableSession"("bookingId");

-- CreateIndex
CREATE INDEX "TableSession_tableId_idx" ON "TableSession"("tableId");

-- CreateIndex
CREATE INDEX "TableSession_staffId_idx" ON "TableSession"("staffId");

-- CreateIndex
CREATE INDEX "TableSession_customerId_idx" ON "TableSession"("customerId");

-- CreateIndex
CREATE INDEX "TableSession_branchId_idx" ON "TableSession"("branchId");

-- CreateIndex
CREATE INDEX "SessionPlayer_sessionId_idx" ON "SessionPlayer"("sessionId");

-- CreateIndex
CREATE INDEX "SessionPlayer_customerId_idx" ON "SessionPlayer"("customerId");

-- CreateIndex
CREATE UNIQUE INDEX "SessionPlayer_sessionId_customerId_key" ON "SessionPlayer"("sessionId", "customerId");

-- CreateIndex
CREATE INDEX "SessionSplit_sessionId_idx" ON "SessionSplit"("sessionId");

-- CreateIndex
CREATE UNIQUE INDEX "SessionSplit_sessionId_playerId_key" ON "SessionSplit"("sessionId", "playerId");

-- CreateIndex
CREATE INDEX "RateConfig_branchId_tableType_isActive_idx" ON "RateConfig"("branchId", "tableType", "isActive");

-- CreateIndex
CREATE UNIQUE INDEX "Bill_sessionId_key" ON "Bill"("sessionId");

-- CreateIndex
CREATE UNIQUE INDEX "Bill_billNumber_key" ON "Bill"("billNumber");

-- CreateIndex
CREATE INDEX "Bill_branchId_idx" ON "Bill"("branchId");

-- CreateIndex
CREATE INDEX "Payment_branchId_idx" ON "Payment"("branchId");

-- CreateIndex
CREATE INDEX "BillNumberSequence_branchId_idx" ON "BillNumberSequence"("branchId");

-- CreateIndex
CREATE UNIQUE INDEX "BillNumberSequence_branchId_fiscalYear_key" ON "BillNumberSequence"("branchId", "fiscalYear");

-- CreateIndex
CREATE UNIQUE INDEX "BillCorrection_creditNoteNo_key" ON "BillCorrection"("creditNoteNo");

-- CreateIndex
CREATE INDEX "BillCorrection_branchId_idx" ON "BillCorrection"("branchId");

-- CreateIndex
CREATE INDEX "BillCorrection_originalBillId_idx" ON "BillCorrection"("originalBillId");

-- CreateIndex
CREATE INDEX "CreditEntry_customerId_idx" ON "CreditEntry"("customerId");

-- CreateIndex
CREATE INDEX "CreditEntry_staffId_idx" ON "CreditEntry"("staffId");

-- CreateIndex
CREATE UNIQUE INDEX "Membership_userId_key" ON "Membership"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "MembershipConfig_tier_key" ON "MembershipConfig"("tier");

-- CreateIndex
CREATE INDEX "Booking_tableId_slotStart_slotEnd_idx" ON "Booking"("tableId", "slotStart", "slotEnd");

-- CreateIndex
CREATE INDEX "Booking_customerId_idx" ON "Booking"("customerId");

-- CreateIndex
CREATE INDEX "Booking_branchId_idx" ON "Booking"("branchId");

-- CreateIndex
CREATE INDEX "AuditLog_actorId_idx" ON "AuditLog"("actorId");

-- CreateIndex
CREATE INDEX "AuditLog_action_idx" ON "AuditLog"("action");

-- CreateIndex
CREATE INDEX "AuditLog_createdAt_idx" ON "AuditLog"("createdAt");

-- CreateIndex
CREATE INDEX "AuditLog_branchId_idx" ON "AuditLog"("branchId");

-- CreateIndex
CREATE INDEX "MenuCategory_branchId_isActive_idx" ON "MenuCategory"("branchId", "isActive");

-- CreateIndex
CREATE UNIQUE INDEX "MenuCategory_branchId_name_key" ON "MenuCategory"("branchId", "name");

-- CreateIndex
CREATE INDEX "MenuItem_branchId_isAvailable_idx" ON "MenuItem"("branchId", "isAvailable");

-- CreateIndex
CREATE INDEX "MenuItem_categoryId_idx" ON "MenuItem"("categoryId");

-- CreateIndex
CREATE UNIQUE INDEX "MenuItem_branchId_name_key" ON "MenuItem"("branchId", "name");

-- CreateIndex
CREATE INDEX "Supplier_branchId_idx" ON "Supplier"("branchId");

-- CreateIndex
CREATE UNIQUE INDEX "Supplier_branchId_name_key" ON "Supplier"("branchId", "name");

-- CreateIndex
CREATE INDEX "StockItem_branchId_idx" ON "StockItem"("branchId");

-- CreateIndex
CREATE UNIQUE INDEX "StockItem_branchId_name_key" ON "StockItem"("branchId", "name");

-- CreateIndex
CREATE INDEX "MenuItemStockRecipe_stockItemId_idx" ON "MenuItemStockRecipe"("stockItemId");

-- CreateIndex
CREATE UNIQUE INDEX "MenuItemStockRecipe_menuItemId_stockItemId_key" ON "MenuItemStockRecipe"("menuItemId", "stockItemId");

-- CreateIndex
CREATE INDEX "StockMovement_branchId_createdAt_idx" ON "StockMovement"("branchId", "createdAt");

-- CreateIndex
CREATE INDEX "StockMovement_stockItemId_createdAt_idx" ON "StockMovement"("stockItemId", "createdAt");

-- CreateIndex
CREATE INDEX "StockMovement_referenceId_idx" ON "StockMovement"("referenceId");

-- CreateIndex
CREATE INDEX "FoodOrder_branchId_state_idx" ON "FoodOrder"("branchId", "state");

-- CreateIndex
CREATE INDEX "FoodOrder_sessionId_idx" ON "FoodOrder"("sessionId");

-- CreateIndex
CREATE INDEX "FoodOrder_tableId_idx" ON "FoodOrder"("tableId");

-- CreateIndex
CREATE INDEX "FoodOrder_createdAt_idx" ON "FoodOrder"("createdAt");

-- CreateIndex
CREATE INDEX "FoodOrderLine_orderId_idx" ON "FoodOrderLine"("orderId");

-- CreateIndex
CREATE INDEX "FoodOrderLine_menuItemId_idx" ON "FoodOrderLine"("menuItemId");

-- CreateIndex
CREATE INDEX "Kot_branchId_createdAt_idx" ON "Kot"("branchId", "createdAt");

-- CreateIndex
CREATE INDEX "Kot_orderId_idx" ON "Kot"("orderId");

-- CreateIndex
CREATE UNIQUE INDEX "Kot_branchId_kotNumber_key" ON "Kot"("branchId", "kotNumber");

-- CreateIndex
CREATE INDEX "Offer_branchId_isActive_idx" ON "Offer"("branchId", "isActive");

-- CreateIndex
CREATE UNIQUE INDEX "Offer_branchId_couponCode_key" ON "Offer"("branchId", "couponCode");

-- CreateIndex
CREATE INDEX "OfferUsage_offerId_usedAt_idx" ON "OfferUsage"("offerId", "usedAt");

-- CreateIndex
CREATE INDEX "OfferUsage_customerId_offerId_idx" ON "OfferUsage"("customerId", "offerId");

-- CreateIndex
CREATE UNIQUE INDEX "StampCardConfig_branchId_key" ON "StampCardConfig"("branchId");

-- CreateIndex
CREATE INDEX "CustomerStampCard_branchId_idx" ON "CustomerStampCard"("branchId");

-- CreateIndex
CREATE UNIQUE INDEX "CustomerStampCard_branchId_customerId_key" ON "CustomerStampCard"("branchId", "customerId");

-- CreateIndex
CREATE UNIQUE INDEX "StampEvent_sessionId_key" ON "StampEvent"("sessionId");

-- CreateIndex
CREATE INDEX "StampEvent_cardId_createdAt_idx" ON "StampEvent"("cardId", "createdAt");

-- CreateIndex
CREATE INDEX "StampEvent_branchId_createdAt_idx" ON "StampEvent"("branchId", "createdAt");
