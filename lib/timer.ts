import { TableSession } from "@prisma/client";

export type TimerStatus = "RUNNING" | "WARNING" | "TIME_OVER" | "PAUSED";

export type SessionTimerState = {
  elapsedMs: number;
  remainingMs: number;
  bookedMs: number;
  status: TimerStatus;
  overrunMs: number;
  frameCount?: number;
  frameDurationMs?: number;
  currentFrame?: number;
};

const WARNING_THRESHOLD_MS = 5 * 60 * 1000; // 5 minutes
const DEMO_MULTIPLIER = process.env.DEMO_MODE === "true" ? 60 : 1;

/** Pure function — computes timer state from stored timestamps. No DB calls. */
export function computeTimerState(
  session: Pick<
    TableSession,
    | "startedAt"
    | "pausedAt"
    | "resumedAt"
    | "endedAt"
    | "timeOverAt"
    | "totalPausedMs"
    | "bookedMinutes"
    | "frameCount"
    | "billingMode"
  > & { rateSnapshot: { frameDurationMinutes: number } },
  now: Date
): SessionTimerState {
  const startMs = session.startedAt.getTime();
  const nowMs = now.getTime();

  // Booked duration in real ms (accounting for demo multiplier at read time)
  let bookedRealMs: number;
  const frameDurationMs =
    session.billingMode === "PER_FRAME"
      ? (session.rateSnapshot.frameDurationMinutes * 60 * 1000) / DEMO_MULTIPLIER
      : 0;
  if (session.billingMode === "PER_FRAME") {
    bookedRealMs =
      (session.frameCount * session.rateSnapshot.frameDurationMinutes * 60 * 1000) /
      DEMO_MULTIPLIER;
  } else {
    bookedRealMs = ((session.bookedMinutes ?? 60) * 60 * 1000) / DEMO_MULTIPLIER;
  }

  if (session.pausedAt && !session.resumedAt) {
    // Currently paused
    const pauseStart = session.pausedAt.getTime();
    const elapsedBeforePauseMs =
      (pauseStart - startMs - session.totalPausedMs) * DEMO_MULTIPLIER;
    return {
      elapsedMs: elapsedBeforePauseMs,
      remainingMs: Math.max(0, bookedRealMs * DEMO_MULTIPLIER - elapsedBeforePauseMs),
      bookedMs: bookedRealMs * DEMO_MULTIPLIER,
      status: "PAUSED",
      overrunMs: 0,
      frameCount: session.frameCount,
      frameDurationMs,
      currentFrame: session.billingMode === "PER_FRAME"
        ? Math.min(session.frameCount, Math.floor(elapsedBeforePauseMs / frameDurationMs) + 1)
        : 0,
    };
  }

  const wallElapsedMs = nowMs - startMs;
  const elapsedMs = Math.max(0, (wallElapsedMs - session.totalPausedMs) * DEMO_MULTIPLIER);
  const bookedMs = bookedRealMs * DEMO_MULTIPLIER;
  const remainingMs = Math.max(0, bookedMs - elapsedMs);
  const overrunMs = session.timeOverAt
    ? Math.max(0, (nowMs - session.timeOverAt.getTime()) * DEMO_MULTIPLIER)
    : 0;

  let status: TimerStatus;
  if (elapsedMs >= bookedMs) {
    status = "TIME_OVER";
  } else if (remainingMs <= WARNING_THRESHOLD_MS) {
    status = "WARNING";
  } else {
    status = "RUNNING";
  }

  const currentFrame = session.billingMode === "PER_FRAME"
    ? Math.min(session.frameCount, Math.floor(elapsedMs / frameDurationMs) + 1)
    : 0;

  return {
    elapsedMs,
    remainingMs,
    bookedMs,
    status,
    overrunMs,
    frameCount: session.frameCount,
    frameDurationMs,
    currentFrame,
  };
}

export function formatDuration(ms: number): string {
  const totalSeconds = Math.floor(Math.abs(ms) / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  if (hours > 0) {
    return `${hours}:${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
  }
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

export type TimerDisplay = {
  label: string;
  value: string;
  prefix: string;
  color: string; // Tailwind class
};

/**
 * Returns the correct display value for a timer state.
 * TIME_OVER shows overrun as "+MM:SS", not elapsed.
 * This fixes the "24:55:11 shown as elapsed" bug.
 */
export function formatTimerDisplay(state: SessionTimerState): TimerDisplay {
  switch (state.status) {
    case "TIME_OVER":
      return {
        label: "Over by",
        value: formatDuration(state.overrunMs),
        prefix: "+",
        color: "text-danger-text",
      };
    case "WARNING":
      return {
        label: "Remaining",
        value: formatDuration(state.remainingMs),
        prefix: "",
        color: "text-warning-text",
      };
    case "PAUSED":
      return {
        label: "Paused at",
        value: formatDuration(state.elapsedMs),
        prefix: "",
        color: "text-info-text",
      };
    default:
      return {
        label: "Elapsed",
        value: formatDuration(state.elapsedMs),
        prefix: "",
        color: "text-green-400",
      };
  }
}
