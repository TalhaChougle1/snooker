import { describe, it, expect } from "vitest";
import { computeRingPct } from "../../components/ui/CircularProgress";

describe("computeRingPct", () => {
  const FRAME_MS = 35 * 60 * 1000;
  const HOUR_MS = 60 * 60 * 1000;

  it("returns 0 when elapsed is 0", () => {
    expect(computeRingPct(0, FRAME_MS, "RUNNING")).toBe(0);
  });

  it("returns ~48 for 16:55 elapsed on 35-min frame (not 100%)", () => {
    const elapsed = 16 * 60 * 1000 + 55 * 1000;
    const pct = computeRingPct(elapsed, FRAME_MS, "RUNNING", "PER_FRAME");
    expect(pct).toBe(48);
  });

  it("returns ~97 for 1:04 left on 35-min frame (WARNING)", () => {
    const elapsed = FRAME_MS - 64_000;
    const pct = computeRingPct(elapsed, FRAME_MS, "WARNING", "PER_FRAME");
    expect(pct).toBe(97);
  });

  it("returns 50 at half duration", () => {
    expect(computeRingPct(FRAME_MS / 2, FRAME_MS, "RUNNING")).toBe(50);
  });

  it("returns 100 when elapsed equals booked", () => {
    expect(computeRingPct(FRAME_MS, FRAME_MS, "RUNNING")).toBe(100);
  });

  it("clamps to 100 when elapsed exceeds booked", () => {
    expect(computeRingPct(FRAME_MS * 2, FRAME_MS, "RUNNING")).toBe(100);
  });

  it("returns 100 for TIME_OVER regardless of elapsed", () => {
    expect(computeRingPct(10_000, FRAME_MS, "TIME_OVER")).toBe(100);
    expect(computeRingPct(0, FRAME_MS, "TIME_OVER")).toBe(100);
  });

  it("amber threshold: returns >= 80 at 80%", () => {
    const pct = computeRingPct(FRAME_MS * 0.8, FRAME_MS, "RUNNING");
    expect(pct).toBe(80);
  });

  it("open-ended per-hour (bookedMs = 0): uses current 60-min billed hour", () => {
    const thirtyMins = 30 * 60 * 1000;
    expect(computeRingPct(thirtyMins, 0, "RUNNING", "PER_HOUR")).toBe(50);
    const seventyFiveMins = 75 * 60 * 1000;
    expect(computeRingPct(seventyFiveMins, 0, "RUNNING", "PER_HOUR")).toBe(25);
  });

  it("open-ended rolls over at 60 min boundary", () => {
    expect(computeRingPct(HOUR_MS, 0, "RUNNING")).toBe(0);
  });

  it("never returns negative", () => {
    expect(computeRingPct(-1000, FRAME_MS, "RUNNING")).toBe(0);
  });
});
