/**
 * Clean demo seed — single branch, 5 standard + 2 VIP tables.
 * No Mira Road. No food/kitchen/QR/salary models.
 */
import "dotenv/config";
import { PrismaBetterSqlite3 } from "@prisma/adapter-better-sqlite3";
import {
  PrismaClient, Role, TableStatus, TableType, TaxMode,
  BillingMode, GameType, MembershipTier, BookingStatus, PaymentMethod
} from "@prisma/client";
import argon2 from "argon2";

const adapter = new PrismaBetterSqlite3({ url: process.env.DATABASE_URL ?? "file:./prisma/dev.db" });
const prisma = new PrismaClient({ adapter });

function minsAgo(m: number) { return new Date(Date.now() - m * 60_000); }
function hoursFromNow(h: number) { return new Date(Date.now() + h * 3_600_000); }
function daysAgo(d: number, h = 14): Date {
  const dt = new Date();
  dt.setDate(dt.getDate() - d);
  dt.setHours(h, 0, 0, 0);
  return dt;
}
function rand(seed: number) {
  const x = Math.sin(seed * 9301 + 49297) * 233280;
  return x - Math.floor(x);
}

async function main() {
  console.log("🌱 Seeding demo database…\n");

  // ── 1. Single branch ──────────────────────────────────────────
  const branch = await prisma.branch.upsert({
    where: { id: "branch-main" },
    update: { name: "Ace Lounge", code: "ACE", address: "Demo Location" },
    create: { id: "branch-main", name: "Ace Lounge", code: "ACE", address: "Demo Location" },
  });

  await prisma.clubProfile.upsert({
    where: { branchId: branch.id },
    update: { name: "Ace Lounge", gstTablePct: 18, gstFoodPct: 5, taxMode: TaxMode.TAX_EXCLUSIVE },
    create: { branchId: branch.id, name: "Ace Lounge", gstTablePct: 18, gstFoodPct: 5, taxMode: TaxMode.TAX_EXCLUSIVE },
  });
  console.log("✓ Branch: Ace Lounge");

  // ── 2. Rate configs ───────────────────────────────────────────
  await prisma.rateConfig.upsert({
    where: { id: "rc-standard" },
    update: { isActive: true },
    create: {
      id: "rc-standard", branchId: branch.id, tableType: TableType.STANDARD,
      frameRateSingles: 8000, frameRateDoubles: 12000,
      happyFrameSingles: 6000, happyFrameDoubles: 9000,
      minuteRateSingles: 200, minuteRateDoubles: 300,
      happyMinuteSingles: 150, happyMinuteDoubles: 225,
      hourRateSingles: 10000, hourRateDoubles: 15000,
      happyHourSingles: 7500, happyHourDoubles: 11250,
      frameDurationMinutes: 35,
      happyStartHour: 10, happyStartMinute: 0,
      happyEndHour: 16, happyEndMinute: 0,
      gracePeriodMinutes: 2, creditLimitPaise: 200000,
      defaultAdvancePct: 50, isActive: true, createdBy: "seed",
    },
  });

  await prisma.rateConfig.upsert({
    where: { id: "rc-vip" },
    update: { isActive: true },
    create: {
      id: "rc-vip", branchId: branch.id, tableType: TableType.VIP,
      frameRateSingles: 15000, frameRateDoubles: 22000,
      happyFrameSingles: 12000, happyFrameDoubles: 18000,
      minuteRateSingles: 400, minuteRateDoubles: 600,
      happyMinuteSingles: 300, happyMinuteDoubles: 450,
      hourRateSingles: 20000, hourRateDoubles: 30000,
      happyHourSingles: 15000, happyHourDoubles: 22000,
      frameDurationMinutes: 35,
      happyStartHour: 10, happyStartMinute: 0,
      happyEndHour: 16, happyEndMinute: 0,
      gracePeriodMinutes: 2, creditLimitPaise: 200000,
      defaultAdvancePct: 100, isActive: true, createdBy: "seed",
    },
  });
  console.log("✓ Rate configs (Standard + VIP)");

  // ── 3. Membership config ──────────────────────────────────────
  const mcData = [
    { tier: MembershipTier.NONE,    monthlyFeePaise: 0,      tableDiscountPct: 0,  bookingWindowDays: 1,  priorityPeak: false, freePlayMinutes: 0,   guestPasses: 0, advancePct: 50, freeLateCancel: 0, loyaltyMultiplierX10: 0  },
    { tier: MembershipTier.STARTER, monthlyFeePaise: 49900,  tableDiscountPct: 5,  bookingWindowDays: 3,  priorityPeak: false, freePlayMinutes: 0,   guestPasses: 0, advancePct: 50, freeLateCancel: 0, loyaltyMultiplierX10: 10 },
    { tier: MembershipTier.BASIC,   monthlyFeePaise: 99900,  tableDiscountPct: 10, bookingWindowDays: 7,  priorityPeak: true,  freePlayMinutes: 60,  guestPasses: 1, advancePct: 25, freeLateCancel: 1, loyaltyMultiplierX10: 15 },
    { tier: MembershipTier.PREMIUM, monthlyFeePaise: 199900, tableDiscountPct: 20, bookingWindowDays: 14, priorityPeak: true,  freePlayMinutes: 180, guestPasses: 3, advancePct: 0,  freeLateCancel: 2, loyaltyMultiplierX10: 20 },
  ];
  for (const mc of mcData) {
    await prisma.membershipConfig.upsert({ where: { tier: mc.tier }, update: mc, create: { ...mc, updatedBy: "seed" } });
  }
  console.log("✓ Membership configs");

  // ── 4. Passwords ──────────────────────────────────────────────
  const adminPw    = await argon2.hash("Admin@123");
  const staffPw    = await argon2.hash("Staff@123");
  const creditPw   = await argon2.hash("Credit@123");
  const customerPw = await argon2.hash("Customer@123");

  // ── 5. Admin ──────────────────────────────────────────────────
  const admin = await prisma.user.upsert({
    where: { email: "admin@acelounge.com" },
    update: { passwordHash: adminPw },
    create: { email: "admin@acelounge.com", name: "Admin User", role: Role.SUPER_ADMIN, passwordHash: adminPw, branchId: branch.id },
  });

  // ── 6. Staff ──────────────────────────────────────────────────
  const staffData = [
    { email: "staff1@acelounge.com", name: "Rahul Kumar",  phone: "9876543201" },
    { email: "staff2@acelounge.com", name: "Priya Singh",  phone: "9876543202" },
    { email: "staff3@acelounge.com", name: "Arjun Sharma", phone: "9876543203" },
    { email: "staff4@acelounge.com", name: "Meera Patel",  phone: "9876543204" },
  ];
  const staff = await Promise.all(staffData.map(s =>
    prisma.user.upsert({
      where: { email: s.email },
      update: { name: s.name, branchId: branch.id, passwordHash: staffPw, creditPasswordHash: creditPw },
      create: { ...s, branchId: branch.id, role: Role.STAFF, passwordHash: staffPw, creditPasswordHash: creditPw },
    })
  ));

  // StaffProfile (required by some screens)
  for (let i = 0; i < staff.length; i++) {
    await prisma.staffProfile.upsert({
      where: { userId: staff[i].id },
      update: { branchId: branch.id, baseSalaryPaise: 2500000 + i * 200000, role: Role.STAFF },
      create: { userId: staff[i].id, branchId: branch.id, role: Role.STAFF, baseSalaryPaise: 2500000 + i * 200000 },
    });
  }
  console.log("✓ Staff (4)");

  // ── 7. Customers (25) ─────────────────────────────────────────
  const customerRows = [
    // Non-member (6)
    { email: "alice@example.com",   name: "Alice Fernandes", phone: "9123456701", tier: null },
    { email: "bob@example.com",     name: "Bob Nair",        phone: "9123456702", tier: null },
    { email: "carlos@example.com",  name: "Carlos D'Souza",  phone: "9123456703", tier: null },
    { email: "deepa@example.com",   name: "Deepa Krishnan",  phone: "9123456704", tier: null },
    { email: "elan@example.com",    name: "Elan Murugan",    phone: "9123456705", tier: null },
    { email: "farah@example.com",   name: "Farah Sheikh",    phone: "9123456706", tier: null },
    // Starter (6)
    { email: "charlie@example.com", name: "Charlie Menon",   phone: "9123456707", tier: MembershipTier.STARTER },
    { email: "diana@example.com",   name: "Diana Reddy",     phone: "9123456708", tier: MembershipTier.STARTER },
    { email: "ganesh@example.com",  name: "Ganesh Iyer",     phone: "9123456709", tier: MembershipTier.STARTER },
    { email: "hema@example.com",    name: "Hema Subramaniam",phone: "9123456710", tier: MembershipTier.STARTER },
    { email: "imran@example.com",   name: "Imran Khan",      phone: "9123456711", tier: MembershipTier.STARTER },
    { email: "jaya@example.com",    name: "Jaya Nair",       phone: "9123456712", tier: MembershipTier.STARTER },
    // Basic (7)
    { email: "evan@example.com",    name: "Evan Thomas",     phone: "9123456713", tier: MembershipTier.BASIC },
    { email: "fiona@example.com",   name: "Fiona Joseph",    phone: "9123456714", tier: MembershipTier.BASIC },
    { email: "kiran@example.com",   name: "Kiran Desai",     phone: "9123456715", tier: MembershipTier.BASIC },
    { email: "leela@example.com",   name: "Leela Pillai",    phone: "9123456716", tier: MembershipTier.BASIC },
    { email: "mohan@example.com",   name: "Mohan Rao",       phone: "9123456717", tier: MembershipTier.BASIC },
    { email: "nisha@example.com",   name: "Nisha Verma",     phone: "9123456718", tier: MembershipTier.BASIC },
    { email: "omar@example.com",    name: "Omar Farooq",     phone: "9123456719", tier: MembershipTier.BASIC },
    // Premium (6)
    { email: "george@example.com",  name: "George Mathew",   phone: "9123456720", tier: MembershipTier.PREMIUM },
    { email: "hannah@example.com",  name: "Hannah Pillai",   phone: "9123456721", tier: MembershipTier.PREMIUM },
    { email: "priya@example.com",   name: "Priya Nambiar",   phone: "9123456722", tier: MembershipTier.PREMIUM },
    { email: "raj@example.com",     name: "Raj Kapoor",      phone: "9123456723", tier: MembershipTier.PREMIUM },
    { email: "sunita@example.com",  name: "Sunita Sharma",   phone: "9123456724", tier: MembershipTier.PREMIUM },
    { email: "tara@example.com",    name: "Tara Singh",      phone: "9123456725", tier: MembershipTier.PREMIUM },
  ];

  const customers = await Promise.all(customerRows.map(c =>
    prisma.user.upsert({
      where: { email: c.email },
      update: { name: c.name, passwordHash: customerPw },
      create: { email: c.email, name: c.name, phone: c.phone, role: Role.CUSTOMER, passwordHash: customerPw },
    })
  ));

  const now = new Date();
  const nextMonth = new Date(now.getTime() + 30 * 86_400_000);
  for (let i = 0; i < customerRows.length; i++) {
    const tier = customerRows[i].tier;
    if (!tier) continue;
    await prisma.membership.upsert({
      where: { userId: customers[i].id },
      update: { tier, endDate: nextMonth },
      create: {
        userId: customers[i].id, tier,
        startDate: new Date(now.getTime() - 10 * 86_400_000),
        endDate: nextMonth,
        loyaltyPoints: 50 + Math.floor(rand(i) * 400),
        freePlayUsedMins: tier === MembershipTier.BASIC ? 20 : tier === MembershipTier.PREMIUM ? 60 : 0,
      },
    });
  }
  console.log("✓ Customers (25) + memberships");

  // ── 8. Tables: 5 Standard + 2 VIP ────────────────────────────
  const tableData = [
    { number: 1, name: "Table 1", code: "T1", type: TableType.STANDARD, status: TableStatus.TIME_OVER },
    { number: 2, name: "Table 2", code: "T2", type: TableType.STANDARD, status: TableStatus.WARNING  },
    { number: 3, name: "Table 3", code: "T3", type: TableType.STANDARD, status: TableStatus.RUNNING  },
    { number: 4, name: "Table 4", code: "T4", type: TableType.STANDARD, status: TableStatus.RESERVED },
    { number: 5, name: "Table 5", code: "T5", type: TableType.STANDARD, status: TableStatus.FREE     },
    { number: 6, name: "VIP 1",   code: "V1", type: TableType.VIP,      status: TableStatus.RUNNING  },
    { number: 7, name: "VIP 2",   code: "V2", type: TableType.VIP,      status: TableStatus.FREE     },
  ];

  const tables = await Promise.all(tableData.map(t =>
    prisma.table.upsert({
      where: { id: `table-${t.code.toLowerCase()}` },
      update: { name: t.name, number: t.number, type: t.type, status: t.status, branchId: branch.id, minimumBillPaise: t.type === TableType.VIP ? 100000 : 0 },
      create: {
        id: `table-${t.code.toLowerCase()}`, branchId: branch.id,
        number: t.number, name: t.name, code: t.code,
        type: t.type, status: t.status,
        minimumBillPaise: t.type === TableType.VIP ? 100000 : 0,
        vipAdvancePct: t.type === TableType.VIP ? 100 : 50,
      },
    })
  ));
  console.log("✓ Tables: Table 1–5 (Standard) + VIP 1–2");

  // ── 9. Rate snapshot ──────────────────────────────────────────
  const snap = await prisma.rateSnapshot.create({
    data: {
      rateConfigId: "rc-standard",
      frameRateSingles: 8000, frameRateDoubles: 12000,
      happyFrameSingles: 6000, happyFrameDoubles: 9000,
      minuteRateSingles: 200, minuteRateDoubles: 300,
      happyMinuteSingles: 150, happyMinuteDoubles: 225,
      hourRateSingles: 10000, hourRateDoubles: 15000,
      happyHourSingles: 7500, happyHourDoubles: 11250,
      frameDurationMinutes: 35, happyStartHour: 10, happyStartMinute: 0,
      happyEndHour: 16, happyEndMinute: 0,
    },
  });

  const vipSnap = await prisma.rateSnapshot.create({
    data: {
      rateConfigId: "rc-vip",
      frameRateSingles: 15000, frameRateDoubles: 22000,
      happyFrameSingles: 12000, happyFrameDoubles: 18000,
      minuteRateSingles: 400, minuteRateDoubles: 600,
      happyMinuteSingles: 300, happyMinuteDoubles: 450,
      hourRateSingles: 20000, hourRateDoubles: 30000,
      happyHourSingles: 15000, happyHourDoubles: 22000,
      frameDurationMinutes: 35, happyStartHour: 10, happyStartMinute: 0,
      happyEndHour: 16, happyEndMinute: 0,
    },
  });

  // ── 10. Live sessions ─────────────────────────────────────────
  // Table 1: TIME_OVER (started 50 min ago, 35-min frame → 15 min over)
  await prisma.tableSession.create({
    data: {
      branchId: branch.id, tableId: tables[0].id,
      staffId: staff[0].id, customerId: customers[1].id,
      billingMode: BillingMode.PER_FRAME, gameType: GameType.SINGLES,
      rateSnapshotId: snap.id, frameCount: 1,
      startedAt: minsAgo(50), timeOverAt: minsAgo(15),
    },
  });

  // Table 2: WARNING (started 32 min ago, 35-min frame → 3 min left)
  await prisma.tableSession.create({
    data: {
      branchId: branch.id, tableId: tables[1].id,
      staffId: staff[1].id, customerId: customers[6].id,
      billingMode: BillingMode.PER_FRAME, gameType: GameType.DOUBLES,
      rateSnapshotId: snap.id, frameCount: 1,
      startedAt: minsAgo(32),
    },
  });

  // Table 3: RUNNING (started 18 min ago, 60-min block)
  await prisma.tableSession.create({
    data: {
      branchId: branch.id, tableId: tables[2].id,
      staffId: staff[2].id, customerId: customers[12].id,
      billingMode: BillingMode.PER_HOUR, gameType: GameType.SINGLES,
      rateSnapshotId: snap.id, bookedMinutes: 60,
      startedAt: minsAgo(18),
    },
  });

  // VIP 1: RUNNING (started 25 min ago, 60-min VIP block)
  await prisma.tableSession.create({
    data: {
      branchId: branch.id, tableId: tables[5].id,
      staffId: staff[0].id, customerId: customers[19].id,
      billingMode: BillingMode.PER_HOUR, gameType: GameType.SINGLES,
      rateSnapshotId: vipSnap.id, bookedMinutes: 60,
      startedAt: minsAgo(25),
    },
  });
  console.log("✓ Live sessions (Table 1 TIME_OVER, Table 2 WARNING, Table 3 RUNNING, VIP 1 RUNNING)");

  // Table 4: RESERVED booking
  await prisma.booking.create({
    data: {
      branchId: branch.id,
      tableId: tables[3].id, customerId: customers[14].id,
      slotStart: hoursFromNow(0.5),
      slotEnd:   hoursFromNow(1.5),
      billingMode: BillingMode.PER_HOUR, gameType: GameType.SINGLES,
      status: BookingStatus.CONFIRMED, advancePaise: 5000, advancePaid: true,
    },
  });
  console.log("✓ Upcoming booking on Table 4");

  // ── 11. Historical sessions (45 days of revenue) ──────────────
  let count = 0;
  for (let day = 1; day <= 45; day++) {
    const dow = new Date(Date.now() - day * 86_400_000).getDay();
    const isWeekend = dow === 0 || dow === 5 || dow === 6;
    const sessionsPerDay = isWeekend ? 6 + Math.floor(rand(day) * 4) : 3 + Math.floor(rand(day) * 3);

    for (let s = 0; s < sessionsPerDay; s++) {
      const hour = 10 + Math.floor(rand(day * 20 + s) * 10);
      const tableIdx = Math.floor(rand(day * 20 + s + 1) * 5); // tables 0–4 (standard)
      const custIdx  = Math.floor(rand(day * 20 + s + 2) * customers.length);
      const staffIdx = Math.floor(rand(day * 20 + s + 3) * staff.length);
      const isHappy  = hour >= 10 && hour < 16;
      const game     = rand(day * 20 + s + 4) > 0.5 ? GameType.DOUBLES : GameType.SINGLES;
      const duration = 35 + Math.floor(rand(day * 20 + s + 5) * 60);
      const startAt  = daysAgo(day, hour);
      const endAt    = new Date(startAt.getTime() + duration * 60_000);
      const totalPaise = isHappy
        ? (game === GameType.DOUBLES ? 9000 : 6000) + Math.floor(rand(day * 20 + s + 6) * 3000)
        : (game === GameType.DOUBLES ? 12000 : 8000) + Math.floor(rand(day * 20 + s + 7) * 4000);
      const payMethod = [PaymentMethod.CASH, PaymentMethod.UPI, PaymentMethod.UPI, PaymentMethod.CARD][Math.floor(rand(day * 20 + s + 8) * 4)];

      const sess = await prisma.tableSession.create({
        data: {
          branchId: branch.id,
          tableId: tables[tableIdx].id,
          staffId: staff[staffIdx].id,
          customerId: customers[custIdx].id,
          billingMode: BillingMode.PER_FRAME,
          gameType: game,
          rateSnapshotId: snap.id,
          frameCount: 1,
          startedAt: startAt,
          endedAt: endAt,
        },
      });

      const bill = await prisma.bill.create({
        data: {
          branchId: branch.id,
          sessionId: sess.id,
          billNumber: `DEMO-${day}-${s}`,
          status: "FINAL",
          subtotalPaise: totalPaise,
          totalPaise,
          taxableTablePaise: Math.round(totalPaise / 1.18),
          cgstPaise: Math.round(totalPaise * 0.09),
          sgstPaise: Math.round(totalPaise * 0.09),
          finalizedAt: endAt,
          clubSnapshotJson: "{}",
          rateSnapshotJson: "{}",
          lineItems: { create: [{ description: `${game} frame (${isHappy ? "happy-hour" : "standard"})`, amountPaise: totalPaise, isDiscount: false }] },
        },
      });

      await prisma.payment.create({
        data: {
          branchId: branch.id,
          billId: bill.id,
          method: payMethod,
          amountPaise: totalPaise,
          verifiedAt: endAt,
          status: "VERIFIED",
        },
      });
      count++;
    }
  }
  console.log(`✓ Historical sessions (${count} across 45 days)`);

  // ── 12. Credit entries ────────────────────────────────────────
  // bob — ₹1,800 (AT-2 test fixture)
  await prisma.creditEntry.create({
    data: { customerId: customers[1].id, staffId: staff[0].id, amountPaise: 180000, reason: "Session credit", phone: "9123456702", runningBalancePaise: 180000 },
  });
  // charlie — ₹500
  await prisma.creditEntry.create({
    data: { customerId: customers[6].id, staffId: staff[1].id, amountPaise: 50000, reason: "Walk-in credit", phone: "9123456707", runningBalancePaise: 50000 },
  });
  // george — ₹1,900 (near limit)
  await prisma.creditEntry.create({
    data: { customerId: customers[19].id, staffId: staff[2].id, amountPaise: 190000, reason: "VIP session credit", phone: "9123456720", runningBalancePaise: 190000 },
  });
  console.log("✓ Credit entries");

  // ── 13. Audit log ─────────────────────────────────────────────
  const actions = ["LOGIN", "SESSION_START", "SESSION_END", "PAYMENT_TAKEN", "CREDIT_ISSUED", "BOOKING_CREATED", "LOGOUT"];
  for (let i = 0; i < 60; i++) {
    await prisma.auditLog.create({
      data: {
        branchId: branch.id,
        actorId: staff[i % 4].id,
        action: actions[i % actions.length],
        createdAt: new Date(Date.now() - Math.floor(rand(i + 200) * 7 * 86_400_000)),
        ipAddress: `192.168.1.${10 + (i % 4)}`,
      },
    });
  }
  console.log("✓ Audit log (60 entries)");

  console.log(`
🎱 Seed complete!

Tables:    Table 1–5 (Standard) + VIP 1–2
Branch:    Ace Lounge (single branch, no duplicates)

Demo credentials:
  Admin:    admin@acelounge.com / Admin@123
  Staff 1:  staff1@acelounge.com / Staff@123  (credit pw: Credit@123)
  Staff 2:  staff2@acelounge.com / Staff@123
  Staff 3:  staff3@acelounge.com / Staff@123
  Staff 4:  staff4@acelounge.com / Staff@123
  Customer: alice@example.com / Customer@123
  Customer: bob@example.com / Customer@123 (owes ₹1,800)
`);
}

main().catch(console.error).finally(() => prisma.$disconnect());
