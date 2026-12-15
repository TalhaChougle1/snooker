import { describe, expect, it } from "vitest";
import { calculateBookingRefundPaise } from "@/lib/booking-cancellation";

describe("booking cancellation refunds", () => {
  it("returns 50% when cancelled exactly one hour before", () => {
    expect(calculateBookingRefundPaise(10_000, 60 * 60 * 1000)).toBe(5_000);
  });

  it("returns 50% when cancelled more than one hour before", () => {
    expect(calculateBookingRefundPaise(10_000, 61 * 60 * 1000)).toBe(5_000);
  });

  it("returns no refund inside one hour", () => {
    expect(calculateBookingRefundPaise(10_000, 59 * 60 * 1000)).toBe(0);
  });

  it("returns no refund when the booking has no advance", () => {
    expect(calculateBookingRefundPaise(0, 24 * 60 * 60 * 1000)).toBe(0);
  });
});
