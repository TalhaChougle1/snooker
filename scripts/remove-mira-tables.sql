-- Step 1: Get Mira Road table IDs (for reference)
-- DELETE all records tied to Mira Road tables

-- QR tokens
DELETE FROM "TableQrToken" WHERE "tableId" IN (
  SELECT id FROM "Table" WHERE "branchId" = 'branch-mira-road'
);

-- Public start requests
DELETE FROM "PublicStartRequest" WHERE "tableId" IN (
  SELECT id FROM "Table" WHERE "branchId" = 'branch-mira-road'
);

-- QR payment requests
DELETE FROM "QrPaymentRequest" WHERE "tableId" IN (
  SELECT id FROM "Table" WHERE "branchId" = 'branch-mira-road'
);

-- Bookings
DELETE FROM "Booking" WHERE "tableId" IN (
  SELECT id FROM "Table" WHERE "branchId" = 'branch-mira-road'
);

-- Bill line items, splits, bills for sessions on Mira Road tables
DELETE FROM "BillLineItem" WHERE "billId" IN (
  SELECT b.id FROM "Bill" b
  INNER JOIN "TableSession" ts ON ts.id = b."sessionId"
  WHERE ts."tableId" IN (SELECT id FROM "Table" WHERE "branchId" = 'branch-mira-road')
);
DELETE FROM "BillSplit" WHERE "billId" IN (
  SELECT b.id FROM "Bill" b
  INNER JOIN "TableSession" ts ON ts.id = b."sessionId"
  WHERE ts."tableId" IN (SELECT id FROM "Table" WHERE "branchId" = 'branch-mira-road')
);
DELETE FROM "Payment" WHERE "billId" IN (
  SELECT b.id FROM "Bill" b
  INNER JOIN "TableSession" ts ON ts.id = b."sessionId"
  WHERE ts."tableId" IN (SELECT id FROM "Table" WHERE "branchId" = 'branch-mira-road')
);
DELETE FROM "Bill" WHERE "sessionId" IN (
  SELECT id FROM "TableSession" WHERE "tableId" IN (
    SELECT id FROM "Table" WHERE "branchId" = 'branch-mira-road'
  )
);

-- Sessions
DELETE FROM "SessionExtension" WHERE "sessionId" IN (
  SELECT id FROM "TableSession" WHERE "tableId" IN (
    SELECT id FROM "Table" WHERE "branchId" = 'branch-mira-road'
  )
);
DELETE FROM "TableSession" WHERE "tableId" IN (
  SELECT id FROM "Table" WHERE "branchId" = 'branch-mira-road'
);

-- Tables
DELETE FROM "Table" WHERE "branchId" = 'branch-mira-road';

-- Reassign staff from Mira Road to Bhayandar
UPDATE "User" SET "branchId" = 'branch-bhayandar'
WHERE "branchId" = 'branch-mira-road';

-- Also reassign StaffProfile
UPDATE "StaffProfile" SET "branchId" = 'branch-bhayandar'
WHERE "branchId" = 'branch-mira-road';

-- Remove Mira Road rate configs
DELETE FROM "RateConfig" WHERE "branchId" = 'branch-mira-road';
