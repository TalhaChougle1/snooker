import prisma from "./db";
import { computeTimerState } from "./timer";
import { broadcastTableUpdate, broadcastTimerTick, broadcastTimeOver, broadcastWarning } from "./sse";
import { getTableDevice } from "./providers";
import { createAlert } from "./alerts";
import { TableStatus } from "@prisma/client";

declare global {
  // eslint-disable-next-line no-var
  var __timerJobRunning: boolean | undefined;
}

const warningSentSet = new Set<string>(); // sessionIds that have had WARNING emitted

export function startTimerJob(): void {
  if (global.__timerJobRunning) return;
  global.__timerJobRunning = true;

  const tick = async () => {
    try {
      await runTimerTick();
    } catch (e) {
      console.error("[timer-job] error:", e);
    }
    setTimeout(tick, 1000);
  };

  setTimeout(tick, 1000);
}

async function runTimerTick(): Promise<void> {
  const now = new Date();

  // All running/warning sessions
  const sessions = await prisma.tableSession.findMany({
    where: {
      endedAt: null,
      isVoided: false,
      table: { status: { in: ["RUNNING", "WARNING", "TIME_OVER"] } },
    },
    include: { rateSnapshot: true, table: true },
  });

  for (const session of sessions) {
    const state = computeTimerState(session, now);

    // Broadcast timer tick (include bookedMs so client progress rings stay accurate)
    broadcastTimerTick(
      {
        sessionId: session.id,
        tableId: session.tableId,
        elapsedMs: state.elapsedMs,
        remainingMs: state.remainingMs,
        bookedMs: state.bookedMs,
        status: state.status,
        overrunMs: state.overrunMs,
        frameCount: state.frameCount,
        frameDurationMs: state.frameDurationMs,
        currentFrame: state.currentFrame,
      },
      session.tableId
    );

    // WARNING threshold crossing
    if (state.status === "WARNING" && !warningSentSet.has(session.id)) {
      warningSentSet.add(session.id);
      broadcastWarning(session.tableId, state.remainingMs);
      if (session.table.status !== "WARNING") {
        await prisma.table.update({ where: { id: session.tableId }, data: { status: "WARNING" } });
        broadcastTableUpdate({ tableId: session.tableId, status: "WARNING" }, session.tableId);
      }
    }

    // TIME_OVER crossing
    if (state.status === "TIME_OVER" && session.table.status !== "TIME_OVER") {
      const timeOverAt = now;
      await prisma.tableSession.update({ where: { id: session.id }, data: { timeOverAt } });
      await prisma.table.update({ where: { id: session.tableId }, data: { status: "TIME_OVER" } });
      broadcastTimeOver(session.tableId, session.id);
      broadcastTableUpdate({ tableId: session.tableId, status: "TIME_OVER" }, session.tableId);

      // Blink table light
      try {
        await getTableDevice().setLight(session.tableId, "BLINK");
      } catch (e) { /* non-critical */ }

      // Schedule light off after grace period
      const rateConfig = await prisma.rateConfig.findFirst({ where: { isActive: true } });
      const graceMs = (rateConfig?.gracePeriodMinutes ?? 2) * 60 * 1000;
      setTimeout(async () => {
        try {
          // Only switch off if still TIME_OVER and unpaid
          const current = await prisma.tableSession.findUnique({ where: { id: session.id } });
          if (current && !current.endedAt) {
            await getTableDevice().setLight(session.tableId, "OFF");
          }
        } catch (e) { /* non-critical */ }
      }, graceMs);
    }
  }

  // Check for TIME_OVER unpaid > 10 minutes (run every minute, rough check)
  if (now.getSeconds() === 0 || now.getSeconds() === 30) {
    const tenMinAgo = new Date(now.getTime() - 10 * 60 * 1000);
    const unpaidTimeOver = await prisma.tableSession.findMany({
      where: {
        timeOverAt: { lt: tenMinAgo },
        endedAt: null,
        isVoided: false,
      },
      include: {
        table: true,
        customer: { select: { name: true } },
        bill: { include: { payments: true } },
      },
    });
    for (const s of unpaidTimeOver) {
      const paid = s.bill?.payments?.some((p) => p.verifiedAt != null) ?? false;
      if (!paid) {
        const existingAlert = await prisma.alert.findFirst({
          where: { type: "TIME_OVER_UNPAID", relatedId: s.id, acknowledgedAt: null },
        });
        if (!existingAlert) {
          await createAlert(
            "TIME_OVER_UNPAID",
            `${s.table.name} · ${s.customer?.name ?? "Walk-in"} — time over and unpaid`,
            s.id
          );
        }
      }
    }
  }
}
