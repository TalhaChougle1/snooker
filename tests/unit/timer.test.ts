import { describe, it, expect } from "vitest";
import { formatTimerDisplay, formatDuration } from "../../lib/timer";
import type { SessionTimerState } from "../../lib/timer";

function makeState(overrides: Partial<SessionTimerState>): SessionTimerState {
  return {
    elapsedMs: 0,
    remainingMs: 0,
    bookedMs: 35 * 60 * 1000,
    status: "RUNNING",
    overrunMs: 0,
    ...overrides,
  };
}

describe("formatTimerDisplay", () => {
  it("TIME_OVER: shows overrun with + prefix, not elapsed", () => {
    const state = makeState({
      status: "TIME_OVER",
      elapsedMs: 25 * 60 * 1000,  // 25 min elapsed (the old bug showed this)
      overrunMs: 3 * 60 * 1000 + 42 * 1000, // 3 min 42 s overrun
      remainingMs: 0,
    });
    const display = formatTimerDisplay(state);
    expect(display.value).toBe("03:42");
    expect(display.prefix).toBe("+");
    expect(display.label).toBe("Over by");
    // Must NOT show the elapsed 25:00
    expect(display.value).not.toBe("25:00");
  });

  it("TIME_OVER: 0 overrun shows 00:00", () => {
    const state = makeState({ status: "TIME_OVER", overrunMs: 0 });
    const display = formatTimerDisplay(state);
    expect(display.value).toBe("00:00");
    expect(display.prefix).toBe("+");
  });

  it("TIME_OVER: overrun > 1 hour formats as HH:MM:SS", () => {
    const state = makeState({
      status: "TIME_OVER",
      overrunMs: 90 * 60 * 1000 + 5 * 1000, // 1h 30m 5s
    });
    const display = formatTimerDisplay(state);
    expect(display.value).toBe("1:30:05");
  });

  it("WARNING: shows remaining time", () => {
    const state = makeState({ status: "WARNING", remainingMs: 4 * 60 * 1000 + 30 * 1000 });
    const display = formatTimerDisplay(state);
    expect(display.value).toBe("04:30");
    expect(display.label).toBe("Remaining");
    expect(display.prefix).toBe("");
  });

  it("PAUSED: shows elapsed", () => {
    const state = makeState({ status: "PAUSED", elapsedMs: 15 * 60 * 1000 });
    const display = formatTimerDisplay(state);
    expect(display.value).toBe("15:00");
    expect(display.label).toBe("Paused at");
  });

  it("RUNNING: shows elapsed", () => {
    const state = makeState({ status: "RUNNING", elapsedMs: 10 * 60 * 1000 + 25 * 1000 });
    const display = formatTimerDisplay(state);
    expect(display.value).toBe("10:25");
    expect(display.prefix).toBe("");
  });
});

describe("formatDuration", () => {
  it("formats sub-hour durations as MM:SS", () => {
    expect(formatDuration(0)).toBe("00:00");
    expect(formatDuration(65 * 1000)).toBe("01:05");
    expect(formatDuration(59 * 60 * 1000 + 59 * 1000)).toBe("59:59");
  });

  it("formats hour+ durations as H:MM:SS", () => {
    expect(formatDuration(60 * 60 * 1000)).toBe("1:00:00");
    expect(formatDuration(90 * 60 * 1000 + 5 * 1000)).toBe("1:30:05");
  });
});
