import { describe, it, expect } from "vitest";

function computeRefund(slotStart: Date, cancelledAt: Date, advancePaise: number): number {
  const msUntilSlot = slotStart.getTime() - cancelledAt.getTime();
  const hoursUntilSlot = msUntilSlot / 3_600_000;
  if (hoursUntilSlot > 1) return advancePaise; // full refund
  return Math.floor(advancePaise * 0.5); // 50% refund
}

describe("Booking cancellation refund logic", () => {
  const slotStart = new Date("2026-06-15T14:00:00+05:30");
  const advance = 10_000; // ₹100 advance

  it("gives 100% refund when cancelled more than 1 hour before", () => {
    const cancelAt = new Date(slotStart.getTime() - 2 * 60 * 60 * 1000); // 2 hours before
    expect(computeRefund(slotStart, cancelAt, advance)).toBe(10_000);
  });

  it("gives 100% refund when cancelled exactly 61 minutes before", () => {
    const cancelAt = new Date(slotStart.getTime() - 61 * 60 * 1000);
    expect(computeRefund(slotStart, cancelAt, advance)).toBe(10_000);
  });

  it("gives 50% refund when cancelled exactly 60 minutes before", () => {
    const cancelAt = new Date(slotStart.getTime() - 60 * 60 * 1000);
    expect(computeRefund(slotStart, cancelAt, advance)).toBe(5_000);
  });

  it("gives 50% refund when cancelled 30 minutes before (AT-6 scenario)", () => {
    const cancelAt = new Date(slotStart.getTime() - 30 * 60 * 1000);
    expect(computeRefund(slotStart, cancelAt, advance)).toBe(5_000);
  });

  it("gives 50% refund when cancelled at slot time", () => {
    expect(computeRefund(slotStart, slotStart, advance)).toBe(5_000);
  });

  it("floors the refund to integer paise", () => {
    const oddAdvance = 10_001;
    const cancelAt = new Date(slotStart.getTime() - 30 * 60 * 1000);
    const refund = computeRefund(slotStart, cancelAt, oddAdvance);
    expect(Number.isInteger(refund)).toBe(true);
    expect(refund).toBe(5_000); // Math.floor(10001 * 0.5) = 5000
  });
});
