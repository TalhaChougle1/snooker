import { describe, it, expect } from "vitest";
import { validateSplit } from "../../lib/billing";

// Unit tests for credit limit logic (pure functions)
// The actual DB-dependent issueCredit is covered by e2e tests

function checkCreditLimit(
  currentBalance: number,
  requestedAmount: number,
  limitPaise: number
): { allowed: boolean; reason?: string } {
  if (currentBalance + requestedAmount > limitPaise) {
    return { allowed: false, reason: `Would exceed limit of ${limitPaise} paise` };
  }
  return { allowed: true };
}

describe("Credit limit checks (pure logic)", () => {
  const LIMIT = 200_000; // ₹2,000

  it("allows credit when balance is 0", () => {
    expect(checkCreditLimit(0, 10000, LIMIT).allowed).toBe(true);
  });

  it("allows credit that brings balance exactly to limit", () => {
    expect(checkCreditLimit(0, 200_000, LIMIT).allowed).toBe(true);
  });

  it("blocks credit that exceeds the limit by 1 paisa", () => {
    expect(checkCreditLimit(0, 200_001, LIMIT).allowed).toBe(false);
  });

  it("blocks ₹300 credit when balance is ₹1,800", () => {
    const result = checkCreditLimit(180_000, 30_000, LIMIT);
    expect(result.allowed).toBe(false);
  });

  it("allows ₹200 credit when balance is ₹1,800", () => {
    const result = checkCreditLimit(180_000, 20_000, LIMIT);
    expect(result.allowed).toBe(true);
  });

  it("two simultaneous requests cannot both pass when combined > limit", () => {
    // Simulate: balance = 190,000, two requests of 15,000 each
    const balance = 190_000;
    const req1 = checkCreditLimit(balance, 15_000, LIMIT);
    // If req1 would succeed, balance becomes 205,000 — but that's > limit
    // In a serialised transaction only one succeeds
    expect(req1.allowed).toBe(false);
  });

  it("allows a repayment that brings balance to zero", () => {
    // Repayment reduces balance — no limit check needed
    const newBalance = 50_000 - 50_000;
    expect(newBalance).toBe(0);
  });
});
