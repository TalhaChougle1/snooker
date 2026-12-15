import {
  PrismaClient, Role, TableStatus, BillingMode, GameType,
  MembershipTier, BookingStatus, PaymentMethod, AlertType, TableType, TaxMode,
  OfferKind, OfferApplicability, RewardType, AttendanceStatus, SalaryStatus
} from "@prisma/client";
import { PrismaBetterSqlite3 } from "@prisma/adapter-better-sqlite3";
import argon2 from "argon2";
import "dotenv/config";
import { signQrToken, hashQrToken } from "../lib/qr";

const adapter = new PrismaBetterSqlite3({ url: process.env.DATABASE_URL ?? "file:./prisma/dev.db" });
const prisma   = new PrismaClient({ adapter });

function daysAgoAt(days: number, hour: number, minute = 0): Date {
  const d = new Date();
  d.setDate(d.getDate() - days);
  d.setHours(hour, minute, 0, 0);
  return d;
}
function minsAgo(m: number): Date {
  return new Date(Date.now() - m * 60_000);
}
function minsFromNow(m: number): Date {
  return new Date(Date.now() + m * 60_000);
}
function hoursFromNow(h: number): Date {
  return new Date(Date.now() + h * 3_600_000);
}

// Deterministic pseudo-random helper so seed is consistent across runs
function seededRand(seed: number): number {
  const x = Math.sin(seed * 9301 + 49297) * 233280;
  return x - Math.floor(x);
}

async function main() {
  console.log("🌱 Starting idempotent 45-day The Ace Lounge seed…");

  // ── Clean transactional / demo tables for idempotency ──────────
  await prisma.payment.deleteMany();
  await prisma.qrActionAudit.deleteMany();
  await prisma.qrPaymentRequest.deleteMany();
  await prisma.publicStartRequest.deleteMany();
  await prisma.tableQrToken.deleteMany();
  await prisma.billSplit.deleteMany();
  await prisma.billLineItem.deleteMany();
  await prisma.bill.deleteMany();
  await prisma.sessionExtension.deleteMany();
  await prisma.auditLog.deleteMany();
  await prisma.creditEntry.deleteMany();
  await prisma.alert.deleteMany();
  await prisma.tableSession.deleteMany();
  await prisma.rateSnapshot.deleteMany({ where: { rateConfigId: "seed-rate-config" } });
  await prisma.booking.deleteMany();
  await prisma.appSession.deleteMany();
  await prisma.kot.deleteMany();
  await prisma.foodOrderLine.deleteMany();
  await prisma.foodOrder.deleteMany();
  await prisma.stockMovement.deleteMany();
  await prisma.menuItemStockRecipe.deleteMany();
  await prisma.menuItem.deleteMany();
  await prisma.menuCategory.deleteMany();
  await prisma.stockItem.deleteMany();
  await prisma.supplier.deleteMany();
  await prisma.stampEvent.deleteMany();
  await prisma.customerStampCard.deleteMany();
  await prisma.stampCardConfig.deleteMany();
  await prisma.offerUsage.deleteMany();
  await prisma.offer.deleteMany();
  await prisma.salarySlip.deleteMany();
  await prisma.salaryRun.deleteMany();
  await prisma.leaveEntry.deleteMany();
  await prisma.attendanceEntry.deleteMany();
  await prisma.staffProfile.deleteMany();
  await prisma.dayCloseReopen.deleteMany();
  await prisma.dayClose.deleteMany();

  // ── Branches and club profiles ─────────────────────────────────
  const bhayandar = await prisma.branch.upsert({
    where: { id: "branch-bhayandar" },
    update: { name: "The Ace Lounge, Bhayandar", code: "BHAYANDAR", address: "Bhayandar" },
    create: { id: "branch-bhayandar", name: "The Ace Lounge, Bhayandar", code: "BHAYANDAR", address: "Bhayandar" },
  });
  const miraRoad = await prisma.branch.upsert({
    where: { id: "branch-mira-road" },
    update: { name: "The Ace Lounge, Mira Road", code: "MIRA_ROAD", address: "Mira Road" },
    create: { id: "branch-mira-road", name: "The Ace Lounge, Mira Road", code: "MIRA_ROAD", address: "Mira Road" },
  });
  for (const branch of [bhayandar, miraRoad]) {
    await prisma.clubProfile.upsert({
      where: { branchId: branch.id },
      update: { name: branch.name, address: branch.address, gstTablePct: 18, gstFoodPct: 5, taxMode: TaxMode.TAX_EXCLUSIVE },
      create: { branchId: branch.id, name: branch.name, address: branch.address, gstTablePct: 18, gstFoodPct: 5, taxMode: TaxMode.TAX_EXCLUSIVE },
    });
  }

  for (const branch of [bhayandar, miraRoad]) {
    await prisma.stampCardConfig.upsert({
      where: { branchId: branch.id },
      update: { unlockCount: 10, rewardType: RewardType.FREE_FRAME, rewardValuePaise: 8000 },
      create: { branchId: branch.id, unlockCount: 10, rewardType: RewardType.FREE_FRAME, rewardValuePaise: 8000 },
    });
  }
  const offerNow = new Date();
  const validUntil = new Date(offerNow.getTime() + 365 * 24 * 60 * 60 * 1000);
  const offers = [
    { id: "seed-offer-weekend", name: "Weekend 15% Off", kind: OfferKind.PERCENTAGE, percentage: 15, valuePaise: 0, applicability: OfferApplicability.TABLE, weekdays: [0, 5, 6], couponCode: null, minTier: MembershipTier.NONE },
    { id: "seed-offer-lunch", name: "Lunch ₹200 Flat", kind: OfferKind.FLAT, percentage: 0, valuePaise: 20000, applicability: OfferApplicability.BOTH, weekdays: [0,1,2,3,4,5,6], couponCode: "LUNCH200", minTier: MembershipTier.STARTER },
    { id: "seed-offer-vip", name: "VIP Food Treat", kind: OfferKind.PERCENTAGE, percentage: 10, valuePaise: 0, applicability: OfferApplicability.FOOD, weekdays: [0,1,2,3,4,5,6], couponCode: "VIPTREAT", minTier: MembershipTier.PREMIUM },
  ];
  for (const offer of offers) {
    await prisma.offer.upsert({
      where: { id: offer.id },
      update: { branchId: bhayandar.id, isActive: true, validFrom: offerNow, validUntil, weekdaysJson: JSON.stringify(offer.weekdays), minTier: offer.minTier, couponCode: offer.couponCode },
      create: {
        id: offer.id, branchId: bhayandar.id, name: offer.name, kind: offer.kind,
        percentage: offer.percentage, valuePaise: offer.valuePaise, applicability: offer.applicability,
        weekdaysJson: JSON.stringify(offer.weekdays), startTime: offer.id === "seed-offer-lunch" ? "12:00" : null,
        endTime: offer.id === "seed-offer-lunch" ? "16:00" : null,
        minTier: offer.minTier, couponCode: offer.couponCode,
        usageLimit: 500, perCustomerLimit: 5, validFrom: offerNow, validUntil, isActive: true,
      },
    });
  }

  // ── Rate Config ────────────────────────────────────────────────
  const rateConfig = await prisma.rateConfig.upsert({
    where: { id: "seed-rate-config" },
    update: { isActive: true, tableType: TableType.STANDARD, branchId: bhayandar.id },
    create: {
      id: "seed-rate-config",
      branchId: bhayandar.id,
      tableType: TableType.STANDARD,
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
    where: { id: "seed-vip-rate-config" },
    update: { isActive: true, branchId: bhayandar.id, tableType: TableType.VIP },
    create: {
      id: "seed-vip-rate-config", branchId: bhayandar.id, tableType: TableType.VIP,
      frameRateSingles: 12000, frameRateDoubles: 18000,
      happyFrameSingles: 9000, happyFrameDoubles: 13500,
      minuteRateSingles: 300, minuteRateDoubles: 450,
      happyMinuteSingles: 225, happyMinuteDoubles: 337,
      hourRateSingles: 15000, hourRateDoubles: 22500,
      happyHourSingles: 11250, happyHourDoubles: 16875,
      frameDurationMinutes: 35, happyStartHour: 10, happyStartMinute: 0,
      happyEndHour: 16, happyEndMinute: 0, gracePeriodMinutes: 2,
      creditLimitPaise: 200000, defaultAdvancePct: 100, isActive: true, createdBy: "seed",
    },
  });
  for (const card of [
    { id: "seed-mira-standard-rate", tableType: TableType.STANDARD, advance: 50, standard: true },
    { id: "seed-mira-vip-rate", tableType: TableType.VIP, advance: 100, standard: false },
  ] as const) {
    await prisma.rateConfig.upsert({
      where: { id: card.id },
      update: { branchId: miraRoad.id, tableType: card.tableType, isActive: true },
      create: {
        id: card.id, branchId: miraRoad.id, tableType: card.tableType,
        frameRateSingles: card.standard ? 8000 : 12000, frameRateDoubles: card.standard ? 12000 : 18000,
        happyFrameSingles: card.standard ? 6000 : 9000, happyFrameDoubles: card.standard ? 9000 : 13500,
        minuteRateSingles: card.standard ? 200 : 300, minuteRateDoubles: card.standard ? 300 : 450,
        happyMinuteSingles: card.standard ? 150 : 225, happyMinuteDoubles: card.standard ? 225 : 337,
        hourRateSingles: card.standard ? 10000 : 15000, hourRateDoubles: card.standard ? 15000 : 22500,
        happyHourSingles: card.standard ? 7500 : 11250, happyHourDoubles: card.standard ? 11250 : 16875,
        frameDurationMinutes: 35, happyStartHour: 10, happyStartMinute: 0, happyEndHour: 16, happyEndMinute: 0,
        gracePeriodMinutes: 2, creditLimitPaise: 200000, defaultAdvancePct: card.advance,
        isActive: true, createdBy: "seed",
      },
    });
  }

  // ── Membership Config ──────────────────────────────────────────
  const mcData = [
    { tier: MembershipTier.NONE,    monthlyFeePaise: 0,      tableDiscountPct: 0,  bookingWindowDays: 1,  priorityPeak: false, freePlayMinutes: 0,   guestPasses: 0, advancePct: 50, freeLateCancel: 0, loyaltyMultiplierX10: 0  },
    { tier: MembershipTier.STARTER, monthlyFeePaise: 49900,  tableDiscountPct: 5,  bookingWindowDays: 3,  priorityPeak: false, freePlayMinutes: 0,   guestPasses: 0, advancePct: 50, freeLateCancel: 0, loyaltyMultiplierX10: 10 },
    { tier: MembershipTier.BASIC,   monthlyFeePaise: 99900,  tableDiscountPct: 10, bookingWindowDays: 7,  priorityPeak: true,  freePlayMinutes: 60,  guestPasses: 1, advancePct: 25, freeLateCancel: 1, loyaltyMultiplierX10: 15 },
    { tier: MembershipTier.PREMIUM, monthlyFeePaise: 199900, tableDiscountPct: 20, bookingWindowDays: 14, priorityPeak: true,  freePlayMinutes: 180, guestPasses: 3, advancePct: 0,  freeLateCancel: 2, loyaltyMultiplierX10: 20 },
  ];
  for (const mc of mcData) {
    await prisma.membershipConfig.upsert({ where: { tier: mc.tier }, update: mc, create: { ...mc, updatedBy: "seed" } });
  }
  console.log("✓ Membership config (4 tiers)");

  // ── Hashed passwords ──────────────────────────────────────────
  const adminPw    = await argon2.hash("Admin@123");
  const staffPw    = await argon2.hash("Staff@123");
  const creditPw   = await argon2.hash("Credit@123");
  const customerPw = await argon2.hash("Customer@123");

  // ── Admin ──────────────────────────────────────────────────────
  const admin = await prisma.user.upsert({
    where: { email: "admin@acelounge.com" },
    update: { name: "Vikram Malhotra", passwordHash: adminPw },
    create: { email: "admin@acelounge.com", name: "Vikram Malhotra", role: Role.SUPER_ADMIN, passwordHash: adminPw },
  });

  // ── Staff (4) ──────────────────────────────────────────────────
  const staffData = [
    { email: "staff1@acelounge.com", name: "Rahul Kumar",   phone: "9876543201" },
    { email: "staff2@acelounge.com", name: "Priya Singh",   phone: "9876543202" },
    { email: "staff3@acelounge.com", name: "Arjun Sharma",  phone: "9876543203" },
    { email: "staff4@acelounge.com", name: "Meera Patel",   phone: "9876543204" },
  ];
  const staff = await Promise.all(staffData.map((s, index) =>
    prisma.user.upsert({
      where: { email: s.email },
      update: { name: s.name, phone: s.phone, branchId: index === 3 ? miraRoad.id : bhayandar.id, passwordHash: staffPw, creditPasswordHash: creditPw, wrongCreditAttempts: 0, creditLockedUntil: null, disabledAt: null },
      create: { ...s, branchId: index === 3 ? miraRoad.id : bhayandar.id, role: Role.STAFF, passwordHash: staffPw, creditPasswordHash: creditPw },
    })
  ));
  console.log("✓ Staff (4)");
  const kitchen = await prisma.user.upsert({
    where: { email: "kitchen@acelounge.com" },
    update: { name: "Kitchen Team", branchId: bhayandar.id, role: Role.KITCHEN, passwordHash: staffPw },
    create: { email: "kitchen@acelounge.com", name: "Kitchen Team", branchId: bhayandar.id, role: Role.KITCHEN, passwordHash: staffPw },
  });

  const team = [...staff, kitchen];
  for (let index = 0; index < team.length; index++) {
    const member = team[index];
    const branchId = member.branchId ?? bhayandar.id;
    await prisma.staffProfile.upsert({
      where: { userId: member.id },
      update: { branchId, role: member.role, baseSalaryPaise: member.role === Role.KITCHEN ? 2200000 : 2500000 + index * 200000 },
      create: { userId: member.id, branchId, role: member.role, baseSalaryPaise: member.role === Role.KITCHEN ? 2200000 : 2500000 + index * 200000 },
    });
  }

  for (let index = 0; index < team.length; index++) {
    const member = team[index];
    const branchId = member.branchId ?? bhayandar.id;
    for (let day = 29; day >= 0; day--) {
      const date = daysAgoAt(day, 0);
      date.setHours(0, 0, 0, 0);
      const shift = (day + index) % 7;
      const checkIn = new Date(date);
      checkIn.setHours(shift === 0 ? 10 : 9, shift === 0 ? 30 : 45, 0, 0);
      const checkOut = new Date(date);
      checkOut.setHours(shift === 6 ? 17 : 18, shift === 6 ? 30 : 15, 0, 0);
      const leave = shift === 6;
      await prisma.attendanceEntry.upsert({
        where: { branchId_userId_date: { branchId, userId: member.id, date } },
        update: leave
          ? { status: AttendanceStatus.LEAVE, leaveMarked: true, checkInAt: null, checkOutAt: null, workedMinutes: 0 }
          : { status: AttendanceStatus.PRESENT, checkInAt: checkIn, checkOutAt: checkOut, workedMinutes: Math.round((checkOut.getTime() - checkIn.getTime()) / 60000), isLate: shift === 0, isEarlyLeave: shift === 6 },
        create: leave
          ? { branchId, userId: member.id, date, status: AttendanceStatus.LEAVE, leaveMarked: true }
          : { branchId, userId: member.id, date, status: AttendanceStatus.PRESENT, checkInAt: checkIn, checkOutAt: checkOut, workedMinutes: Math.round((checkOut.getTime() - checkIn.getTime()) / 60000), isLate: shift === 0, isEarlyLeave: false },
      });
    }
  }

  const salaryRun = await prisma.salaryRun.upsert({
    where: { branchId_month: { branchId: bhayandar.id, month: "2026-12" } },
    update: { status: SalaryStatus.DRAFT, createdById: admin.id },
    create: { branchId: bhayandar.id, month: "2026-12", status: SalaryStatus.DRAFT, createdById: admin.id },
  });
  for (const member of [...staff.filter(s => s.branchId === bhayandar.id), kitchen]) {
    const profile = await prisma.staffProfile.findUnique({ where: { userId: member.id } });
    if (!profile) continue;
    const entries = await prisma.attendanceEntry.findMany({
      where: { userId: member.id, branchId: bhayandar.id, date: { gte: new Date("2026-12-01T00:00:00.000Z"), lt: new Date("2027-01-01T00:00:00.000Z") } },
    });
    const units = entries.reduce((sum, entry) => sum + (entry.status === AttendanceStatus.PRESENT ? 1 : entry.status === AttendanceStatus.HALF_DAY ? 0.5 : 0), 0);
    const attendancePayPaise = Math.round(profile.baseSalaryPaise * units / 26);
    const advancesPaise = member.id === staff[0].id ? 500000 : 0;
    const deductionsPaise = member.id === staff[2].id ? 100000 : 0;
    const incentivesPaise = member.id === kitchen.id ? 300000 : 100000;
    const workedMinutes = entries.reduce((sum, entry) => sum + entry.workedMinutes, 0);
    await prisma.salarySlip.upsert({
      where: { runId_userId: { runId: salaryRun.id, userId: member.id } },
      update: { baseSalaryPaise: profile.baseSalaryPaise, attendancePayPaise, workedMinutes, advancesPaise, deductionsPaise, incentivesPaise, netPayPaise: Math.max(0, attendancePayPaise - advancesPaise - deductionsPaise + incentivesPaise) },
      create: { runId: salaryRun.id, branchId: bhayandar.id, userId: member.id, baseSalaryPaise: profile.baseSalaryPaise, attendancePayPaise, workedMinutes, advancesPaise, deductionsPaise, incentivesPaise, netPayPaise: Math.max(0, attendancePayPaise - advancesPaise - deductionsPaise + incentivesPaise) },
    });
  }

  // ── Customers (40: 10 none, 10 starter, 10 basic, 10 premium) ──
  await prisma.membership.deleteMany();
  await prisma.user.deleteMany({ where: { role: Role.CUSTOMER } });
  const customerData = [
    // Non-member (6)
    { email: "alice@example.com",   name: "Alice Fernandes",  phone: "9123456701", tier: null },
    { email: "bob@example.com",     name: "Bob Nair",         phone: "9123456702", tier: null },
    { email: "carlos@example.com",  name: "Carlos D'Souza",   phone: "9123456703", tier: null },
    { email: "deepa@example.com",   name: "Deepa Krishnan",   phone: "9123456704", tier: null },
    { email: "elan@example.com",    name: "Elan Murugan",     phone: "9123456705", tier: null },
    { email: "farah@example.com",   name: "Farah Sheikh",     phone: "9123456706", tier: null },
    { email: "aarav@example.com",   name: "Aarav Shah",       phone: "9123456731", tier: null },
    { email: "ishita@example.com",  name: "Ishita Kapoor",    phone: "9123456732", tier: null },
    { email: "dev@example.com",     name: "Dev Shah",         phone: "9123456733", tier: null },
    { email: "megha@example.com",   name: "Megha Jain",       phone: "9123456734", tier: null },
    // Starter (8)
    { email: "charlie@example.com", name: "Charlie Menon",    phone: "9123456707", tier: MembershipTier.STARTER },
    { email: "diana@example.com",   name: "Diana Reddy",      phone: "9123456708", tier: MembershipTier.STARTER },
    { email: "ganesh@example.com",  name: "Ganesh Iyer",      phone: "9123456709", tier: MembershipTier.STARTER },
    { email: "hema@example.com",    name: "Hema Subramaniam", phone: "9123456710", tier: MembershipTier.STARTER },
    { email: "imran@example.com",   name: "Imran Khan",       phone: "9123456711", tier: MembershipTier.STARTER },
    { email: "jaya@example.com",    name: "Jaya Nair",        phone: "9123456712", tier: MembershipTier.STARTER },
    { email: "kabir@example.com",   name: "Kabir Malhotra",   phone: "9123456726", tier: MembershipTier.STARTER },
    { email: "latika@example.com",  name: "Latika Joshi",     phone: "9123456727", tier: MembershipTier.STARTER },
    { email: "neil@example.com",    name: "Neil Gomes",       phone: "9123456735", tier: MembershipTier.STARTER },
    { email: "pallavi@example.com", name: "Pallavi Rao",      phone: "9123456736", tier: MembershipTier.STARTER },
    // Basic (8)
    { email: "evan@example.com",    name: "Evan Thomas",      phone: "9123456713", tier: MembershipTier.BASIC },
    { email: "fiona@example.com",   name: "Fiona Joseph",     phone: "9123456714", tier: MembershipTier.BASIC },
    { email: "kiran@example.com",   name: "Kiran Desai",      phone: "9123456715", tier: MembershipTier.BASIC },
    { email: "leela@example.com",   name: "Leela Pillai",     phone: "9123456716", tier: MembershipTier.BASIC },
    { email: "mohan@example.com",   name: "Mohan Rao",        phone: "9123456717", tier: MembershipTier.BASIC },
    { email: "nisha@example.com",   name: "Nisha Verma",      phone: "9123456718", tier: MembershipTier.BASIC },
    { email: "omar@example.com",    name: "Omar Farooq",      phone: "9123456719", tier: MembershipTier.BASIC },
    { email: "rohan@example.com",   name: "Rohan Deshmukh",   phone: "9123456728", tier: MembershipTier.BASIC },
    { email: "sahil@example.com",   name: "Sahil Mehta",      phone: "9123456737", tier: MembershipTier.BASIC },
    { email: "tanya@example.com",   name: "Tanya Bhat",       phone: "9123456738", tier: MembershipTier.BASIC },
    // Premium (8)
    { email: "george@example.com",  name: "George Mathew",    phone: "9123456720", tier: MembershipTier.PREMIUM },
    { email: "hannah@example.com",  name: "Hannah Pillai",    phone: "9123456721", tier: MembershipTier.PREMIUM },
    { email: "priya.n@example.com", name: "Priya Nambiar",    phone: "9123456722", tier: MembershipTier.PREMIUM },
    { email: "raj@example.com",     name: "Raj Kapoor",       phone: "9123456723", tier: MembershipTier.PREMIUM },
    { email: "sunita@example.com",  name: "Sunita Sharma",    phone: "9123456724", tier: MembershipTier.PREMIUM },
    { email: "tara@example.com",    name: "Tara Singh",       phone: "9123456725", tier: MembershipTier.PREMIUM },
    { email: "vikas@example.com",   name: "Vikas Hegde",      phone: "9123456729", tier: MembershipTier.PREMIUM },
    { email: "zoya@example.com",    name: "Zoya Akhtar",      phone: "9123456730", tier: MembershipTier.PREMIUM },
    { email: "aditya@example.com",  name: "Aditya Rao",       phone: "9123456739", tier: MembershipTier.PREMIUM },
    { email: "bhavna@example.com",  name: "Bhavna Shah",      phone: "9123456740", tier: MembershipTier.PREMIUM },
  ];

  const customers = await Promise.all(customerData.map(c =>
    prisma.user.upsert({
      where: { email: c.email },
      update: { name: c.name, phone: c.phone, passwordHash: customerPw },
      create: { email: c.email, name: c.name, phone: c.phone, role: Role.CUSTOMER, passwordHash: customerPw },
    })
  ));

  const now = new Date();
  const nextMonth = new Date(now.getTime() + 30 * 86_400_000);
  for (let i = 0; i < customers.length; i++) {
    const tier = customerData[i].tier;
    if (!tier) continue;
    const loyaltyPoints = 80 + Math.floor(seededRand(i + 1) * 450);
    const freePlayUsedMins =
      tier === MembershipTier.BASIC ? Math.floor(seededRand(i + 10) * 45)
      : tier === MembershipTier.PREMIUM ? Math.floor(seededRand(i + 20) * 110)
      : 0;
    await prisma.membership.upsert({
      where: { userId: customers[i].id },
      update: { tier, endDate: nextMonth, loyaltyPoints, freePlayUsedMins },
      create: {
        userId: customers[i].id, tier,
        startDate: new Date(now.getTime() - 10 * 86_400_000),
        endDate: nextMonth,
        loyaltyPoints, freePlayUsedMins,
      },
    });
  }
  console.log(`✓ Customers (${customers.length}) + memberships`);

  // ── Tables — exact Phase 1 seed layout ─────────────────────────
  const bhayandarTableData = [
    { id: "table-bhayandar-s1", number: 1, name: "Table 1", code: "S1", type: TableType.STANDARD, status: TableStatus.TIME_OVER },
    { id: "table-bhayandar-s2", number: 2, name: "Table 2", code: "S2", type: TableType.STANDARD, status: TableStatus.FREE },
    { id: "table-bhayandar-s3", number: 3, name: "Table 3", code: "S3", type: TableType.STANDARD, status: TableStatus.RUNNING },
    { id: "table-bhayandar-s4", number: 4, name: "Table 4", code: "S4", type: TableType.STANDARD, status: TableStatus.RESERVED },
    { id: "table-bhayandar-s5", number: 5, name: "Table 5", code: "S5", type: TableType.STANDARD, status: TableStatus.FREE },
    { id: "table-bhayandar-v1", number: 6, name: "VIP 1", code: "V1", type: TableType.VIP, status: TableStatus.RUNNING },
    { id: "table-bhayandar-v2", number: 7, name: "VIP 2", code: "V2", type: TableType.VIP, status: TableStatus.FREE },
  ];
  const tables = await Promise.all(bhayandarTableData.map(t =>
    prisma.table.upsert({
      where: { id: t.id },
      update: { branchId: bhayandar.id, number: t.number, name: t.name, code: t.code, type: t.type, status: t.status,
        minimumBillPaise: t.type === TableType.VIP ? 100000 : 0, vipAdvancePct: t.type === TableType.VIP ? 100 : 50 },
      create: { ...t, branchId: bhayandar.id, qrTokenId: `qr-${t.code.toLowerCase()}-bhayandar`,
        minimumBillPaise: t.type === TableType.VIP ? 100000 : 0, vipAdvancePct: t.type === TableType.VIP ? 100 : 50 },
    })
  ));

  const miraTableData = [
    { id: "table-mira-m1", number: 1, name: "Mira Table 1", code: "M1", status: TableStatus.FREE },
    { id: "table-mira-m2", number: 2, name: "Mira Table 2", code: "M2", status: TableStatus.FREE },
    { id: "table-mira-m3", number: 3, name: "Mira Table 3", code: "M3", status: TableStatus.FREE },
    { id: "table-mira-m4", number: 4, name: "Mira Table 4", code: "M4", status: TableStatus.FREE },
  ];
  const miraTables = await Promise.all(miraTableData.map(t =>
    prisma.table.upsert({
      where: { id: t.id },
      update: { branchId: miraRoad.id, number: t.number, name: t.name, code: t.code, type: TableType.STANDARD, status: t.status, minimumBillPaise: 0, vipAdvancePct: 50 },
      create: { ...t, branchId: miraRoad.id, type: TableType.STANDARD, qrTokenId: `qr-${t.code.toLowerCase()}-mira-road`, minimumBillPaise: 0, vipAdvancePct: 50 },
    })
  ));
  for (const table of [...tables, ...miraTables]) {
    const signed = signQrToken(table.id);
    await prisma.tableQrToken.upsert({
      where: { tableId: table.id },
      update: { branchId: table.branchId!, activeAt: new Date(), revokedAt: null, tokenHash: hashQrToken(signed.token), nonce: signed.nonce },
      create: { branchId: table.branchId!, tableId: table.id, tokenHash: hashQrToken(signed.token), nonce: signed.nonce },
    });
  }
  console.log("✓ Branches: 7 Bhayandar tables, 4 Mira Road tables");

  // ── Rate snapshot ──────────────────────────────────────────────
  const snap = await prisma.rateSnapshot.create({
    data: {
      rateConfigId: rateConfig.id,
      frameRateSingles: 8000, frameRateDoubles: 12000,
      happyFrameSingles: 6000, happyFrameDoubles: 9000,
      minuteRateSingles: 200, minuteRateDoubles: 300,
      happyMinuteSingles: 150, happyMinuteDoubles: 225,
      hourRateSingles: 10000, hourRateDoubles: 15000,
      happyHourSingles: 7500, happyHourDoubles: 11250,
      frameDurationMinutes: 35, happyStartHour: 10, happyStartMinute: 0, happyEndHour: 16, happyEndMinute: 0,
    },
  });

  // ── Live sessions ──────────────────────────────────────────────
  const t1Session = await prisma.tableSession.create({
    data: {
      branchId: bhayandar.id,
      tableId: tables[0].id, staffId: staff[0].id, customerId: customers[1].id, // Bob Nair
      billingMode: BillingMode.PER_FRAME, gameType: GameType.SINGLES, rateSnapshotId: snap.id,
      frameCount: 1, startedAt: minsAgo(48), timeOverAt: minsAgo(13),
    },
  });

  const t2Session = await prisma.tableSession.create({
    data: {
      branchId: bhayandar.id,
      tableId: tables[1].id, staffId: staff[1].id, customerId: customers[6].id, // Charlie Menon
      billingMode: BillingMode.PER_FRAME, gameType: GameType.DOUBLES, rateSnapshotId: snap.id,
      frameCount: 1, startedAt: minsAgo(32),
    },
  });

  const t3Session = await prisma.tableSession.create({
    data: {
      branchId: bhayandar.id,
      tableId: tables[2].id, staffId: staff[2].id, customerId: customers[14].id, // Evan Thomas
      billingMode: BillingMode.PER_HOUR, gameType: GameType.SINGLES, rateSnapshotId: snap.id,
      bookedMinutes: 60, startedAt: minsAgo(18),
    },
  });
  console.log("✓ Live sessions (Tables 1–3)");

  // Phase 3 demo QR request/payment queue
  await prisma.publicStartRequest.createMany({
    data: [
      { branchId: bhayandar.id, tableId: tables[4].id, customerName: "Demo Guest", phone: "9000000001", status: "PENDING", expiresAt: hoursFromNow(1) },
      { branchId: bhayandar.id, tableId: tables[6].id, customerName: "VIP Guest", status: "PENDING", expiresAt: hoursFromNow(1) },
      { branchId: bhayandar.id, tableId: tables[1].id, customerName: "Walk-in", status: "PENDING", expiresAt: hoursFromNow(1) },
    ],
  });
  const qrBill = await prisma.bill.create({
    data: {
      branchId: bhayandar.id,
      sessionId: t3Session.id,
      billNumber: "ACE-2026-000000",
      status: "DRAFT",
      subtotalPaise: 50000,
      totalPaise: 59000,
      taxableTablePaise: 50000,
      cgstPaise: 4500,
      sgstPaise: 4500,
      clubSnapshotJson: "{}",
      rateSnapshotJson: "{}",
    },
  });
  await prisma.qrPaymentRequest.createMany({
    data: [
      { branchId: bhayandar.id, tableId: tables[2].id, sessionId: t3Session.id, billId: qrBill.id, submittedAmountPaise: 59000, serverAmountPaise: 59000, status: "PENDING", expiresAt: hoursFromNow(1) },
      { branchId: bhayandar.id, tableId: tables[2].id, sessionId: t3Session.id, billId: qrBill.id, submittedAmountPaise: 59000, serverAmountPaise: 59000, status: "PENDING", expiresAt: hoursFromNow(1) },
      { branchId: bhayandar.id, tableId: tables[2].id, sessionId: t3Session.id, billId: qrBill.id, submittedAmountPaise: 59000, serverAmountPaise: 59000, status: "PENDING", expiresAt: hoursFromNow(1) },
    ],
  });

  // ── 45 days of historical sessions & non-zero daily revenue ────
  // Weekends higher (Fri/Sat/Sun), evening hours (17-22) peak
  const billingModes = [BillingMode.PER_FRAME, BillingMode.PER_MINUTE, BillingMode.PER_HOUR];
  const gameTypes    = [GameType.SINGLES, GameType.DOUBLES];
  const payMethods   = [PaymentMethod.CASH, PaymentMethod.UPI, PaymentMethod.CARD, PaymentMethod.UPI];
  const peakHours    = [11, 13, 15, 17, 18, 19, 20, 21, 22];
  let sessionCount   = 0;
  const existingSeedBills = await prisma.bill.count({ where: { branchId: bhayandar.id } });
  let seedBillNumber = existingSeedBills + 1;

  for (let day = 0; day < 45; day++) {
    const sampleDate = daysAgoAt(day, 12, 0);
    const dow = sampleDate.getDay(); // 0=Sun, 5=Fri, 6=Sat
    const isWeekend = dow === 0 || dow === 5 || dow === 6;
    const baseSessions = isWeekend ? 7 : 4;
    const extra = Math.floor(seededRand(day + 100) * (isWeekend ? 4 : 3));
    const sessionsThisDay = day === 0 ? Math.max(4, baseSessions - 1) : baseSessions + extra;

    for (let s = 0; s < sessionsThisDay; s++) {
      const r1 = seededRand(day * 31 + s * 7 + 1);
      const r2 = seededRand(day * 31 + s * 7 + 2);
      const r3 = seededRand(day * 31 + s * 7 + 3);
      // Bias toward evening peak hours (indices 3..8)
      const hrIdx = r1 > 0.35 ? 3 + Math.floor(r2 * 6) : Math.floor(r2 * 3);
      const hour  = day === 0 ? Math.min(peakHours[hrIdx], Math.max(10, now.getHours() - 1)) : peakHours[hrIdx];
      const min   = Math.floor(r3 * 45);
      const start = daysAgoAt(day, hour, min);
      const durationMins = 35 + Math.floor(r1 * 85); // 35–120 min
      const end   = new Date(start.getTime() + durationMins * 60_000);
      // Keep today's completed sessions strictly in the past
      const safeEnd = end > now ? new Date(now.getTime() - (s + 1) * 15 * 60_000) : end;
      const safeStart = start >= safeEnd ? new Date(safeEnd.getTime() - durationMins * 60_000) : start;

      const mode = billingModes[Math.floor(r1 * 3) % 3];
      const game = (isWeekend || hour >= 18) && r2 > 0.4 ? GameType.DOUBLES : gameTypes[Math.floor(r2 * 2) % 2];
      const tableIdx = (day + s) % 7;
      const custIdx  = Math.floor(r3 * customers.length) % customers.length;
      const staffIdx = (day + s) % staff.length;
      const isHappy  = hour >= 10 && hour < 16;

      let totalPaise: number;
      if (mode === BillingMode.PER_FRAME) {
        const frames = durationMins > 70 ? 2 : 1;
        totalPaise = frames * (game === GameType.SINGLES ? (isHappy ? 6000 : 8000) : (isHappy ? 9000 : 12000));
      } else if (mode === BillingMode.PER_MINUTE) {
        totalPaise = Math.round(durationMins * (isHappy ? 150 : 200) * (game === GameType.DOUBLES ? 1.5 : 1));
      } else {
        totalPaise = Math.round((durationMins / 60) * (isHappy ? 7500 : 10000) * (game === GameType.DOUBLES ? 1.5 : 1));
      }
      if (isWeekend) totalPaise = Math.round(totalPaise * 1.15);

      const sess = await prisma.tableSession.create({
        data: {
          branchId: bhayandar.id,
          tableId: tables[tableIdx].id,
          staffId: staff[staffIdx].id,
          customerId: customers[custIdx].id,
          billingMode: mode,
          gameType: game,
          rateSnapshotId: snap.id,
          frameCount: mode === BillingMode.PER_FRAME && durationMins > 70 ? 2 : 1,
          startedAt: safeStart,
          endedAt: safeEnd,
          bookedMinutes: mode !== BillingMode.PER_FRAME ? durationMins : null,
          createdAt: safeStart,
        },
      });
      const bill = await prisma.bill.create({
        data: {
          branchId: bhayandar.id,
          sessionId: sess.id,
          billNumber: `ACE-2026-${String(seedBillNumber++).padStart(6, "0")}`,
          status: "FINAL",
          subtotalPaise: totalPaise,
          discountPaise: 0,
          taxableTablePaise: totalPaise,
          taxableFoodPaise: 0,
          cgstPaise: Math.round(totalPaise * 18 / 200),
          sgstPaise: Math.round(totalPaise * 18 / 200),
          totalPaise,
          createdAt: safeEnd,
          finalizedAt: safeEnd,
          lineItems: {
            create: [{
              description: `${mode.replace("_", " ").toLowerCase()} · ${game.toLowerCase()} · ${isHappy ? "happy-hour" : "standard"}`,
              amountPaise: totalPaise,
              isDiscount: false,
            }],
          },
        },
      });
      const payMethod = payMethods[(day + s) % payMethods.length];
      await prisma.payment.create({
        data: {
          branchId: bhayandar.id,
          billId: bill.id,
          method: payMethod,
          amountPaise: totalPaise,
          verifiedAt: safeEnd,
          createdAt: safeEnd, // Critical: backdate Payment.createdAt so 45-day revenue query sees every day!
        },
      });
      sessionCount++;
    }
  }
  console.log(`✓ Historical sessions (${sessionCount}) across 45 days with backdated payments`);

  // Seed immutable past-day closes for the reports demo.
  for (let day = 14; day >= 1; day--) {
    const date = daysAgoAt(day, 12, 0).toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
    const start = new Date(`${date}T00:00:00+05:30`);
    const end = new Date(`${date}T23:59:59.999+05:30`);
    const cash = await prisma.payment.findMany({
      where: { branchId: bhayandar.id, method: PaymentMethod.CASH, status: "VERIFIED", createdAt: { gte: start, lte: end } },
      select: { amountPaise: true },
    });
    const expectedCashPaise = cash.reduce((sum, payment) => sum + payment.amountPaise, 0);
    const countedCashPaise = expectedCashPaise + (day % 4 === 0 ? -500 : day % 5 === 0 ? 500 : 0);
    await prisma.dayClose.upsert({
      where: { branchId_date_revision: { branchId: bhayandar.id, date, revision: 1 } },
      update: {},
      create: {
        branchId: bhayandar.id,
        date,
        revision: 1,
        expectedCashPaise,
        countedCashPaise,
        differencePaise: countedCashPaise - expectedCashPaise,
        snapshotJson: JSON.stringify({ expectedCashPaise, countedCashPaise, date }),
        closedById: admin.id,
      },
    });
  }

  // ── 11 Credit entries across distinct dates & times ────────────
  const creditSeeds = [
    // Bob Nair — ₹1,800 outstanding (required by AT-2)
    { custIdx: 1,  staffIdx: 0, amountPaise: 100000, runningBalancePaise: 100000, reason: "Session credit — Singles frames",  daysAgo: 28, hour: 19, min: 20 },
    { custIdx: 1,  staffIdx: 1, amountPaise: 80000,  runningBalancePaise: 180000, reason: "Evening match credit",             daysAgo: 11, hour: 21, min: 10 },
    // Charlie Menon — ₹500
    { custIdx: 6,  staffIdx: 1, amountPaise: 50000,  runningBalancePaise: 50000,  reason: "Walk-in frame credit",             daysAgo: 22, hour: 18, min: 45 },
    // Diana Reddy — ₹300 credited, ₹100 repaid = ₹200
    { custIdx: 7,  staffIdx: 0, amountPaise: 30000,  runningBalancePaise: 30000,  reason: "Tournament practice credit",       daysAgo: 19, hour: 16, min: 15 },
    { custIdx: 7,  staffIdx: 1, amountPaise: -10000, runningBalancePaise: 20000,  reason: "Partial UPI repayment",            daysAgo: 14, hour: 14, min: 30 },
    // George Mathew — ₹1,900 (95% near limit!)
    { custIdx: 22, staffIdx: 2, amountPaise: 120000, runningBalancePaise: 120000, reason: "Premium doubles tab",              daysAgo: 16, hour: 20, min: 0  },
    { custIdx: 22, staffIdx: 0, amountPaise: 70000,  runningBalancePaise: 190000, reason: "Extended hour block credit",       daysAgo: 4,  hour: 21, min: 35 },
    // Evan Thomas — ₹600 credited, ₹600 repaid = ₹0
    { custIdx: 14, staffIdx: 3, amountPaise: 60000,  runningBalancePaise: 60000,  reason: "Frame balance deferred",           daysAgo: 35, hour: 17, min: 50 },
    { custIdx: 14, staffIdx: 2, amountPaise: -60000, runningBalancePaise: 0,      reason: "Full cash settlement",             daysAgo: 25, hour: 13, min: 20 },
    // Hannah Pillai — ₹850 outstanding
    { custIdx: 23, staffIdx: 3, amountPaise: 85000,  runningBalancePaise: 85000,  reason: "Weekend doubles session",          daysAgo: 8,  hour: 19, min: 5  },
    // Kiran Desai — ₹450 outstanding
    { custIdx: 16, staffIdx: 1, amountPaise: 45000,  runningBalancePaise: 45000,  reason: "Table 3 extension credit",         daysAgo: 2,  hour: 18, min: 40 },
  ];
  for (const ce of creditSeeds) {
    await prisma.creditEntry.create({
      data: {
        customerId: customers[ce.custIdx].id,
        staffId: staff[ce.staffIdx].id,
        amountPaise: ce.amountPaise,
        reason: ce.reason,
        phone: customers[ce.custIdx].phone!,
        runningBalancePaise: ce.runningBalancePaise,
        createdAt: daysAgoAt(ce.daysAgo, ce.hour, ce.min),
      },
    });
  }
  console.log(`✓ Credit entries (${creditSeeds.length} across distinct dates)`);

  // ── 15 Bookings (5 today incl Table 4 RESERVED, 5 this week, 5 past) ──
  const bookingSeeds = [
    // Today (5) — first one is Table 4's active reservation for Check-in!
    { custIdx: 22, tableIdx: 3, start: minsFromNow(15),  durMins: 60,  mode: BillingMode.PER_HOUR,   game: GameType.SINGLES, status: BookingStatus.CONFIRMED },
    { custIdx: 0,  tableIdx: 0, start: hoursFromNow(2),  durMins: 60,  mode: BillingMode.PER_HOUR,   game: GameType.SINGLES, status: BookingStatus.CONFIRMED },
    { custIdx: 14, tableIdx: 1, start: hoursFromNow(3),  durMins: 70,  mode: BillingMode.PER_FRAME,  game: GameType.DOUBLES, status: BookingStatus.CONFIRMED },
    { custIdx: 23, tableIdx: 2, start: hoursFromNow(4),  durMins: 90,  mode: BillingMode.PER_HOUR,   game: GameType.DOUBLES, status: BookingStatus.CONFIRMED },
    { custIdx: 6,  tableIdx: 3, start: hoursFromNow(5),  durMins: 60,  mode: BillingMode.PER_MINUTE, game: GameType.SINGLES, status: BookingStatus.CONFIRMED },
    // This week (5)
    { custIdx: 24, tableIdx: 0, start: hoursFromNow(26), durMins: 60,  mode: BillingMode.PER_HOUR,   game: GameType.SINGLES, status: BookingStatus.CONFIRMED },
    { custIdx: 25, tableIdx: 1, start: hoursFromNow(30), durMins: 70,  mode: BillingMode.PER_FRAME,  game: GameType.DOUBLES, status: BookingStatus.CONFIRMED },
    { custIdx: 15, tableIdx: 2, start: hoursFromNow(50), durMins: 60,  mode: BillingMode.PER_HOUR,   game: GameType.SINGLES, status: BookingStatus.CONFIRMED },
    { custIdx: 26, tableIdx: 3, start: hoursFromNow(74), durMins: 105, mode: BillingMode.PER_FRAME,  game: GameType.DOUBLES, status: BookingStatus.CONFIRMED },
    { custIdx: 8,  tableIdx: 0, start: hoursFromNow(98), durMins: 60,  mode: BillingMode.PER_MINUTE, game: GameType.SINGLES, status: BookingStatus.CONFIRMED },
    // Past (5)
    { custIdx: 2,  tableIdx: 1, start: daysAgoAt(2, 18, 0),  durMins: 60, mode: BillingMode.PER_HOUR,  game: GameType.SINGLES, status: BookingStatus.COMPLETED },
    { custIdx: 3,  tableIdx: 2, start: daysAgoAt(4, 19, 0),  durMins: 70, mode: BillingMode.PER_FRAME, game: GameType.DOUBLES, status: BookingStatus.COMPLETED },
    { custIdx: 9,  tableIdx: 0, start: daysAgoAt(6, 17, 0),  durMins: 60, mode: BillingMode.PER_HOUR,  game: GameType.SINGLES, status: BookingStatus.CANCELLED },
    { custIdx: 16, tableIdx: 3, start: daysAgoAt(9, 20, 0),  durMins: 60, mode: BillingMode.PER_HOUR,  game: GameType.DOUBLES, status: BookingStatus.NO_SHOW   },
    { custIdx: 27, tableIdx: 1, start: daysAgoAt(12, 15, 0), durMins: 70, mode: BillingMode.PER_FRAME, game: GameType.SINGLES, status: BookingStatus.COMPLETED },
  ];
  for (const b of bookingSeeds) {
    await prisma.booking.create({
      data: {
        branchId: bhayandar.id,
        tableId: tables[b.tableIdx].id,
        customerId: customers[b.custIdx].id,
        createdByStaff: staff[0].id,
        slotStart: b.start,
        slotEnd: new Date(b.start.getTime() + b.durMins * 60_000),
        billingMode: b.mode,
        gameType: b.game,
        status: b.status,
        advancePaise: 5000,
        advancePaid: true,
        createdAt: new Date(b.start.getTime() - 2 * 3_600_000),
      },
    });
  }
  console.log(`✓ Bookings (${bookingSeeds.length})`);

  // ── Audit logs across 45 days (with rich detail JSON + 1 lockout event) ──
  const auditTemplates = [
    (i: number) => ({
      action: "SESSION_START",
      after: {
        tableNumber: (i % 4) + 1,
        billingMode: billingModes[i % 3],
        gameType: gameTypes[i % 2],
        amountPaise: [8000, 12000, 15000, 22500][i % 4],
      },
    }),
    (i: number) => ({
      action: "PAYMENT_TAKEN",
      after: { tableNumber: (i % 4) + 1, amountPaise: [8000, 12000, 15000, 22500][i % 4], method: payMethods[i % 4] },
    }),
    (i: number) => ({
      action: "SESSION_END",
      after: { tableNumber: (i % 4) + 1, gameType: gameTypes[i % 2], amountPaise: [8000, 12000, 18000][i % 3] },
    }),
    (i: number) => ({
      action: "BOOKING_CREATED",
      after: { tableNumber: (i % 4) + 1, customerName: customers[i % customers.length].name, slotStart: daysAgoAt(i % 10, 18, 0).toISOString() },
    }),
    (i: number) => ({
      action: "LOGIN",
      after: { device: "Reception PC" },
    }),
    (i: number) => ({
      action: "SESSION_EXTEND",
      after: { tableNumber: (i % 4) + 1, addedMinutes: 15 },
    }),
  ];

  // 160 distributed staff audit logs across 45 days
  for (let i = 0; i < 160; i++) {
    const staffIdx = i % staff.length;
    const tmpl = auditTemplates[i % auditTemplates.length](i);
    const dayOffset = Math.floor((i / 160) * 44);
    const hour = 10 + (i % 12);
    const min = (i * 7) % 60;
    await prisma.auditLog.create({
      data: {
        actorId: staff[staffIdx].id,
        action: tmpl.action,
        ipAddress: i % 3 === 0 ? "::1" : `192.168.1.${10 + staffIdx}`,
        after: JSON.stringify(tmpl.after),
        createdAt: daysAgoAt(dayOffset, hour, min),
      },
    });
  }

  // Audit entries matching the 12 credit entries
  for (const ce of creditSeeds) {
    await prisma.auditLog.create({
      data: {
        actorId: staff[ce.staffIdx].id,
        action: ce.amountPaise > 0 ? "CREDIT_ISSUED" : "CREDIT_REPAYMENT",
        ipAddress: "::1",
        after: JSON.stringify({
          customerName: customers[ce.custIdx].name,
          amountPaise: Math.abs(ce.amountPaise),
          reason: ce.reason,
        }),
        createdAt: daysAgoAt(ce.daysAgo, ce.hour, ce.min),
      },
    });
  }

  // Lockout event in Activity (3 wrong attempts + CREDIT_LOCKED on Arjun Sharma)
  for (let attempt = 1; attempt <= 3; attempt++) {
    await prisma.auditLog.create({
      data: {
        actorId: staff[2].id,
        action: "WRONG_CREDIT_PASSWORD",
        ipAddress: "::1",
        after: JSON.stringify({ attempt }),
        createdAt: minsAgo(42 - attempt),
      },
    });
  }
  await prisma.auditLog.create({
    data: {
      actorId: staff[2].id,
      action: "CREDIT_LOCKED",
      ipAddress: "::1",
      after: JSON.stringify({ reason: "3 consecutive wrong credit password attempts" }),
      createdAt: minsAgo(39),
    },
  });
  await prisma.auditLog.create({
    data: {
      actorId: admin.id,
      action: "RATE_CHANGED",
      ipAddress: "::1",
      before: JSON.stringify({ frameRateSingles: 7500 }),
      after: JSON.stringify({ frameRateSingles: 8000 }),
      createdAt: daysAgoAt(5, 11, 15),
    },
  });
  console.log("✓ Audit logs across 45 days (incl. credit lockout event)");

  // ── Food menu, stock, recipes, and live demo orders ─────────────
  const stockNames = [
    ["Tea Powder","g"],["Coffee Beans","g"],["Milk","ml"],["Sugar","g"],["Lemon","pcs"],
    ["Coke Syrup","ml"],["Orange Syrup","ml"],["Water Bottle","pcs"],["Mineral Water","ml"],["Ice","g"],
    ["Bread","pcs"],["Cheese","g"],["Butter","g"],["Paneer","g"],["Chicken","g"],
    ["French Fries","g"],["Maggie Noodles","g"],["Tomato","g"],["Onion","g"],["Samosa","pcs"],
  ] as const;
  const suppliers = await Promise.all([
    prisma.supplier.create({ data: { id: "seed-supplier-provisions", branchId: bhayandar.id, name: "Ace Provisions", phone: "9892000001" } }),
    prisma.supplier.create({ data: { id: "seed-supplier-beverages", branchId: bhayandar.id, name: "Beverage Wholesale", phone: "9892000002" } }),
    prisma.supplier.create({ data: { id: "seed-supplier-fresh", branchId: bhayandar.id, name: "Fresh Market Foods", phone: "9892000003" } }),
  ]);
  const stockItems = [];
  for (let i = 0; i < stockNames.length; i++) {
    const [name, unit] = stockNames[i];
    stockItems.push(await prisma.stockItem.create({
      data: {
        branchId: bhayandar.id,
        name,
        unit,
        quantityBase: i === 3 ? 40 : i === 16 ? 75 : 1000 + i * 100,
        reorderLevel: i === 3 || i === 16 ? 100 : 100,
        costPaise: 500 + i * 25,
        supplierId: suppliers[i % suppliers.length].id,
      },
    }));
  }

  const categoryNames = ["Beverages","Snacks","Mains","Desserts"];
  const categories = [];
  for (let i = 0; i < categoryNames.length; i++) {
    categories.push(await prisma.menuCategory.create({
      data: { branchId: bhayandar.id, name: categoryNames[i], sortOrder: i, isActive: true },
    }));
  }
  const menuNames = [
    "Masala Tea","Green Tea","Coffee","Cold Coffee","Fresh Lime Soda","Orange Juice","Coke","Mineral Water","Lassi","Mocktail",
    "Veg Samosa","Paneer Tikka","Chicken Tikka","Cheese Garlic Bread","French Fries","Veg Burger","Chicken Burger","Nachos","Masala Maggi","Paneer Sandwich",
    "Chicken Biryani","Veg Biryani","Paneer Butter Masala","Butter Naan","Chocolate Brownie",
  ];
  const menuItems = [];
  for (let i = 0; i < menuNames.length; i++) {
    const item = await prisma.menuItem.create({
      data: {
        branchId: bhayandar.id,
        categoryId: categories[i < 10 ? 0 : i < 19 ? 1 : i < 24 ? 2 : 3].id,
        name: menuNames[i],
        description: "Freshly prepared The Ace Lounge favourite",
        pricePaise: 8000 + (i % 8) * 3000,
        isAvailable: i !== 9,
        vipOnly: i === 12 || i === 20 || i === 24,
      },
    });
    menuItems.push(item);
    const stockIndex = i % stockItems.length;
    await prisma.menuItemStockRecipe.create({
      data: { menuItemId: item.id, stockItemId: stockItems[stockIndex].id, quantityBase: 10 + (i % 5) * 5 },
    });
  }

  for (let i = 0; i < 3; i++) {
    const order = await prisma.foodOrder.create({
      data: {
        branchId: bhayandar.id,
        sessionId: i === 0 ? t1Session.id : null,
        tableId: i === 0 ? tables[0].id : tables[(i + 1) % tables.length].id,
        state: i === 0 ? "NEW" : i === 1 ? "PREPARING" : "READY",
        source: i === 0 ? "QR" : "COUNTER",
        customerName: i === 0 ? "QR Guest" : null,
        note: i === 1 ? "Less spicy" : null,
        createdBy: staff[0].id,
        lines: { create: [{
          menuItemId: menuItems[i * 3].id,
          nameSnapshot: menuItems[i * 3].name,
          quantity: i + 1,
          unitPricePaise: menuItems[i * 3].pricePaise,
          lineTotalPaise: menuItems[i * 3].pricePaise * (i + 1),
        }] },
      },
      include: { lines: true },
    });
    await prisma.kot.create({ data: { branchId: bhayandar.id, orderId: order.id, kotNumber: `SEED-${String(i + 1).padStart(4, "0")}` } });
  }
  for (let day = 29; day >= 0; day--) {
    const createdAt = daysAgoAt(day, 12 + (day % 6), 10 + (day % 40));
    const order = await prisma.foodOrder.create({
      data: {
        branchId: bhayandar.id,
        tableId: tables[(day % tables.length)].id,
        state: day % 5 === 0 ? "READY" : day % 4 === 0 ? "PREPARING" : "SERVED",
        source: day % 3 === 0 ? "QR" : "COUNTER",
        createdBy: staff[day % staff.length].id,
        createdAt,
        lines: { create: [{
          menuItemId: menuItems[day % menuItems.length].id,
          nameSnapshot: menuItems[day % menuItems.length].name,
          quantity: 1 + (day % 3),
          unitPricePaise: menuItems[day % menuItems.length].pricePaise,
          lineTotalPaise: menuItems[day % menuItems.length].pricePaise * (1 + (day % 3)),
        }] },
      },
    });
    await prisma.kot.create({
      data: {
        branchId: bhayandar.id,
        orderId: order.id,
        kotNumber: `HIST-${String(30 - day).padStart(4, "0")}`,
        createdAt,
      },
    });
  }
  console.log("✓ Food menu (25 items), stock (20 items), recipes, and 30-day order history");

  // ── Active Alerts ──────────────────────────────────────────────
  await prisma.alert.createMany({
    data: [
      {
        type: AlertType.TIME_OVER_UNPAID,
        message: "Table 1 – time over, unpaid for 13 min (Bob Nair · Rahul Kumar)",
        relatedId: t1Session.id,
        createdAt: minsAgo(3),
      },
      {
        type: AlertType.CREDIT_NEAR_LIMIT,
        message: "George Mathew credit balance ₹1,900 — 95% of ₹2,000 limit",
        relatedId: customers[22].id,
        createdAt: daysAgoAt(4, 21, 35),
      },
      {
        type: AlertType.WRONG_CREDIT_PASSWORD,
        message: "Credit password locked for Arjun Sharma after 3 wrong attempts",
        relatedId: staff[2].id,
        userId: staff[2].id,
        createdAt: minsAgo(39),
      },
    ],
  });
  console.log("✓ Active alerts (3)");

  console.log("\n🎱 Idempotent 45-day seed complete!\n");
  console.log("Demo credentials:");
  console.log("  Admin:    admin@acelounge.com / Admin@123");
  console.log("  Staff 1:  staff1@acelounge.com / Staff@123 (credit: Credit@123)");
  console.log("  Customer: alice@example.com / Customer@123");
  console.log("  Customer: bob@example.com / Customer@123 (owes ₹1,800)");
  console.log("  Customer: george@example.com / Customer@123 (Premium, ₹1,900 / 95% limit)");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
