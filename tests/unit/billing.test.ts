import { describe, it, expect } from "vitest";
import { calculateBill, validateSplit, allocateSplitByPaise, calculateGstExclusive } from "../../lib/billing";
import { BillingMode, GameType } from "@prisma/client";

const snap = {
  id: "s1", rateConfigId: "r1",
  frameRateSingles: 8000, frameRateDoubles: 12000,
  happyFrameSingles: 6000, happyFrameDoubles: 9000,
  minuteRateSingles: 200, minuteRateDoubles: 300,
  happyMinuteSingles: 150, happyMinuteDoubles: 225,
  hourRateSingles: 10000, hourRateDoubles: 15000,
  happyHourSingles: 7500, happyHourDoubles: 11250,
  frameDurationMinutes: 35,
  happyStartHour: 10, happyStartMinute: 0,
  happyEndHour: 16, happyEndMinute: 0,
  createdAt: new Date(),
};

function makeIST(hour: number, minute = 0, day = 1): Date {
  // IST = UTC+5:30, so IST 10:00 = UTC 04:30
  return new Date(`2026-06-${String(day).padStart(2,"0")}T${String(hour).padStart(2,"0")}:${String(minute).padStart(2,"0")}:00+05:30`);
}

const baseInput = {
  mode: BillingMode.PER_FRAME as BillingMode,
  gameType: GameType.SINGLES as GameType,
  pauseIntervals: [] as { start: Date; end: Date }[],
  extensions: [] as { addedMinutes: number; startedAt: Date }[],
  frameCount: 1,
  rateSnapshot: snap,
  memberDiscountPct: 0,
  noDiscount: false,
  memberFreePlayRemainingMins: 0,
};

describe("Per-frame billing", () => {
  it("charges standard rate for a standard-time frame", () => {
    const startedAt = makeIST(18, 0); // 6pm IST — not happy hour
    const endedAt = new Date(startedAt.getTime() + 35 * 60 * 1000);
    const result = calculateBill({ ...baseInput, startedAt, endedAt });
    expect(result.totalPaise).toBe(8000);
  });

  it("charges happy-hour rate for a frame starting in happy hours", () => {
    const startedAt = makeIST(12, 0); // noon IST
    const endedAt = new Date(startedAt.getTime() + 35 * 60 * 1000);
    const result = calculateBill({ ...baseInput, startedAt, endedAt });
    expect(result.totalPaise).toBe(6000);
  });

  it("charges multiple frames correctly", () => {
    const startedAt = makeIST(18, 0);
    const endedAt = new Date(startedAt.getTime() + 70 * 60 * 1000);
    const result = calculateBill({ ...baseInput, startedAt, endedAt, frameCount: 2 });
    expect(result.totalPaise).toBe(16000);
  });
});

describe("Per-minute billing", () => {
  it("charges standard rate for a session entirely outside happy hours", () => {
    const startedAt = makeIST(18, 0); // 6pm
    const endedAt = new Date(startedAt.getTime() + 60 * 60 * 1000); // 1 hour
    const result = calculateBill({ ...baseInput, mode: BillingMode.PER_MINUTE, startedAt, endedAt });
    // 60 min × 200 paise/min = 12000
    expect(result.totalPaise).toBe(12000);
  });

  it("charges happy-hour rate for a session entirely within happy hours", () => {
    const startedAt = makeIST(11, 0); // 11am
    const endedAt = new Date(startedAt.getTime() + 60 * 60 * 1000); // noon
    const result = calculateBill({ ...baseInput, mode: BillingMode.PER_MINUTE, startedAt, endedAt });
    // 60 min × 150 paise/min = 9000
    expect(result.totalPaise).toBe(9000);
  });

  it("splits billing at the 10:00 happy-hour start boundary", () => {
    const startedAt = makeIST(9, 30); // 9:30am — 30 min before happy hour
    const endedAt = makeIST(10, 30); // 10:30am — 30 min into happy hour
    const result = calculateBill({ ...baseInput, mode: BillingMode.PER_MINUTE, startedAt, endedAt });
    // 30 min × 200 (standard) + 30 min × 150 (happy) = 6000 + 4500 = 10500
    expect(result.totalPaise).toBe(10500);
    expect(result.lineItems.filter(li => !li.isDiscount)).toHaveLength(2);
  });

  it("splits billing at the 16:00 happy-hour end boundary", () => {
    const startedAt = makeIST(15, 30); // 3:30pm — 30 min in happy hour
    const endedAt = makeIST(16, 30); // 4:30pm — 30 min after happy hour
    const result = calculateBill({ ...baseInput, mode: BillingMode.PER_MINUTE, startedAt, endedAt });
    // 30 min × 150 (happy) + 30 min × 200 (standard) = 4500 + 6000 = 10500
    expect(result.totalPaise).toBe(10500);
    expect(result.lineItems.filter(li => !li.isDiscount)).toHaveLength(2);
  });

  it("handles a session crossing both happy-hour boundaries", () => {
    const startedAt = makeIST(9, 0); // 1 hour before happy hour
    const endedAt = makeIST(17, 0); // 1 hour after happy hour ends
    const result = calculateBill({ ...baseInput, mode: BillingMode.PER_MINUTE, startedAt, endedAt });
    // 60 min standard + 360 min happy + 60 min standard
    // = 60×200 + 360×150 + 60×200 = 12000 + 54000 + 12000 = 78000
    expect(result.totalPaise).toBe(78000);
    expect(result.lineItems.filter(li => !li.isDiscount)).toHaveLength(3);
  });
});

describe("Discount logic", () => {
  it("applies member discount when greater than happy-hour saving", () => {
    const startedAt = makeIST(18, 0); // standard rate
    const endedAt = new Date(startedAt.getTime() + 60 * 60 * 1000);
    const result = calculateBill({ ...baseInput, mode: BillingMode.PER_MINUTE, startedAt, endedAt, memberDiscountPct: 20 });
    // 12000 - 20% = 9600
    expect(result.totalPaise).toBe(9600);
  });

  it("does not apply discount when noDiscount is true", () => {
    const startedAt = makeIST(18, 0);
    const endedAt = new Date(startedAt.getTime() + 60 * 60 * 1000);
    const result = calculateBill({ ...baseInput, mode: BillingMode.PER_MINUTE, startedAt, endedAt, memberDiscountPct: 20, noDiscount: true });
    expect(result.totalPaise).toBe(12000);
    expect(result.discountPaise).toBe(0);
  });

  it("free play deduction reduces total by equivalent paise", () => {
    const startedAt = makeIST(18, 0);
    const endedAt = new Date(startedAt.getTime() + 60 * 60 * 1000); // 60 min
    // 30 free minutes of a 60-minute session = 50% off
    const result = calculateBill({ ...baseInput, mode: BillingMode.PER_MINUTE, startedAt, endedAt, memberFreePlayRemainingMins: 30 });
    expect(result.totalPaise).toBeLessThan(12000);
    expect(result.totalPaise).toBeGreaterThanOrEqual(0);
  });
});

describe("Bill split validation", () => {
  it("accepts a valid 50:50 split", () => {
    const error = validateSplit(
      [{ playerLabel: "P1", ratioPct: 50, amountPaise: 5000 }, { playerLabel: "P2", ratioPct: 50, amountPaise: 5000 }],
      10000
    );
    expect(error).toBeNull();
  });

  it("accepts a valid 70:30 split", () => {
    const error = validateSplit(
      [{ playerLabel: "P1", ratioPct: 70, amountPaise: 7000 }, { playerLabel: "P2", ratioPct: 30, amountPaise: 3000 }],
      10000
    );
    expect(error).toBeNull();
  });

  it("accepts a 100:0 split", () => {
    const error = validateSplit(
      [{ playerLabel: "P1", ratioPct: 100, amountPaise: 10000 }, { playerLabel: "P2", ratioPct: 0, amountPaise: 0 }],
      10000
    );
    expect(error).toBeNull();
  });

  it("rejects when amounts do not sum to total", () => {
    const error = validateSplit(
      [{ playerLabel: "P1", ratioPct: 50, amountPaise: 5001 }, { playerLabel: "P2", ratioPct: 50, amountPaise: 5000 }],
      10000
    );
    expect(error).not.toBeNull();
  });

  it("rejects when ratio does not sum to 100", () => {
    const error = validateSplit(
      [{ playerLabel: "P1", ratioPct: 60, amountPaise: 6000 }, { playerLabel: "P2", ratioPct: 50, amountPaise: 4000 }],
      10000
    );
    expect(error).not.toBeNull();
  });

  it("rejects amounts off by 1 paisa", () => {
    const error = validateSplit(
      [{ playerLabel: "P1", ratioPct: 50, amountPaise: 4999 }, { playerLabel: "P2", ratioPct: 50, amountPaise: 5000 }],
      10000
    );
    expect(error).not.toBeNull();
  });
});

describe("Phase 2 paise, GST, and VIP minimum", () => {
  it("allocates exact paise with largest remainder", () => {
    expect(allocateSplitByPaise(["A", "B", "C"], [50, 25, 25], 10001)).toEqual([5001, 2500, 2500]);
  });

  it("rejects ratios that do not total 100", () => {
    expect(allocateSplitByPaise(["A", "B"], [70, 20], 10000)).toEqual([]);
  });

  it("calculates equal CGST and SGST", () => {
    const gst = calculateGstExclusive(10000, 18);
    expect(gst.cgstPaise).toBe(900);
    expect(gst.sgstPaise).toBe(900);
    expect(gst.grossPaise).toBe(11800);
  });

  it("applies VIP minimum but not a Standard minimum", () => {
    const vip = calculateBill({
      ...baseInput,
      startedAt: makeIST(18),
      endedAt: makeIST(18, 10),
      mode: BillingMode.PER_MINUTE,
      minimumBillPaise: 100000,
    });
    expect(vip.minimumBillApplied).toBe(true);
    expect(vip.totalPaise).toBe(100000);

    const standard = calculateBill({
      ...baseInput,
      startedAt: makeIST(18),
      endedAt: makeIST(18, 10),
      mode: BillingMode.PER_MINUTE,
      minimumBillPaise: 0,
    });
    expect(standard.minimumBillApplied).toBe(false);
  });
});
