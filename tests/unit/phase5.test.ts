import { describe, expect, it } from "vitest";
import { resolveBestOf, calculatePercentageDiscount, isOfferCurrentlyValid } from "@/lib/offers";
import { applyStampUnlock, stampsForPaidSession } from "@/lib/stamps";
import { escapeCsvRow } from "@/lib/csv";

describe("Phase 5 best-of discounts", () => {
  it("membership wins over a smaller offer", () => {
    expect(resolveBestOf([
      { source: "MEMBERSHIP", discountPaise: 2000 },
      { source: "HAPPY_HOUR", discountPaise: 1500 },
      { source: "OFFER", discountPaise: 1800 },
    ], 10000)).toEqual({ source: "MEMBERSHIP", discountPaise: 2000 });
  });
  it("never stacks and only applies the winning offer", () => {
    expect(resolveBestOf([
      { source: "MEMBERSHIP", discountPaise: 1000 },
      { source: "OFFER", discountPaise: 3000 },
    ], 5000)).toEqual({ source: "OFFER", discountPaise: 3000 });
  });
  it("calculates percentage and validates offer window", () => {
    expect(calculatePercentageDiscount(50000, 15)).toBe(7500);
    expect(isOfferCurrentlyValid({
      weekdaysJson: "[2]",
      startTime: "12:00",
      endTime: "16:00",
      validFrom: new Date("2026-01-01T00:00:00Z"),
      validUntil: new Date("2026-12-31T23:59:59Z"),
      now: new Date("2026-06-15T08:30:00Z"),
    })).toBe(false);
  });
});

describe("Phase 5 stamps and CSV", () => {
  it("awards one stamp normally and two for Premium", () => {
    expect(stampsForPaidSession({ premium: false, paidSessionId: "s1", existingSessionEvent: false })).toBe(1);
    expect(stampsForPaidSession({ premium: true, paidSessionId: "s1", existingSessionEvent: false })).toBe(2);
  });
  it("does not award twice for the same paid session", () => {
    expect(stampsForPaidSession({ premium: true, paidSessionId: "s1", existingSessionEvent: true })).toBe(0);
  });
  it("unlocks configurable rewards and keeps remainder stamps", () => {
    expect(applyStampUnlock(12, 10)).toEqual({ remainingStamps: 2, unlockedRewards: 1 });
  });
  it("escapes CSV cells", () => {
    expect(escapeCsvRow(["Alice", 'A "VIP"', 120])).toBe('"Alice","A ""VIP""","120"');
  });
});
