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
CREATE UNIQUE INDEX "StaffProfile_userId_key" ON "StaffProfile"("userId");
CREATE INDEX "StaffProfile_branchId_idx" ON "StaffProfile"("branchId");
CREATE INDEX "StaffProfile_role_idx" ON "StaffProfile"("role");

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
CREATE UNIQUE INDEX "AttendanceEntry_branchId_userId_date_key" ON "AttendanceEntry"("branchId","userId","date");
CREATE INDEX "AttendanceEntry_branchId_date_idx" ON "AttendanceEntry"("branchId","date");
CREATE INDEX "AttendanceEntry_userId_date_idx" ON "AttendanceEntry"("userId","date");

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
CREATE UNIQUE INDEX "LeaveEntry_branchId_userId_date_key" ON "LeaveEntry"("branchId","userId","date");
CREATE INDEX "LeaveEntry_branchId_date_idx" ON "LeaveEntry"("branchId","date");
CREATE INDEX "LeaveEntry_userId_date_idx" ON "LeaveEntry"("userId","date");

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
CREATE UNIQUE INDEX "SalaryRun_branchId_month_key" ON "SalaryRun"("branchId","month");
CREATE INDEX "SalaryRun_month_idx" ON "SalaryRun"("month");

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
CREATE UNIQUE INDEX "SalarySlip_runId_userId_key" ON "SalarySlip"("runId","userId");
CREATE INDEX "SalarySlip_branchId_userId_idx" ON "SalarySlip"("branchId","userId");
ALTER TABLE "User" ADD COLUMN "disabledAt" DATETIME;

