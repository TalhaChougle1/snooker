"use client";

import { useEffect, useState, useRef } from "react";
import { formatTimerDisplay, formatDuration } from "@/lib/timer";
import CircularProgress, { computeRingPct } from "@/components/ui/CircularProgress";
import MiniTableHeader from "@/components/ui/MiniTableHeader";

type TableInfo = {
  id: string;
  number: number;
  name: string;
  type?: "STANDARD" | "VIP";
  status: string;
  billingMode?: string | null;
  timerState: { elapsedMs: number; remainingMs: number; bookedMs: number; status: string; overrunMs: number } | null;
};

type LiveTimer = { elapsedMs: number; remainingMs: number; bookedMs: number; status: string; overrunMs: number; frameCount?: number; frameDurationMs?: number; currentFrame?: number };

const STATUS_LABEL: Record<string, string> = {
  FREE: "Available",
  RUNNING: "In Play",
  WARNING: "Time Running Low",
  TIME_OVER: "Time Over",
  PAUSED: "Paused",
  RESERVED: "Reserved",
  MAINTENANCE: "Maintenance",
};

export default function TableDisplayClient({ initialTable }: { initialTable: TableInfo | null }) {
  const [table, setTable] = useState<TableInfo | null>(initialTable);
  const [timerState, setTimerState] = useState<LiveTimer | null>(initialTable?.timerState ?? null);
  const [timeOver, setTimeOver] = useState(initialTable?.status === "TIME_OVER");
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const alertedRef = useRef(false);

  const tableId = initialTable?.id ?? "";

  useEffect(() => {
    if (!tableId) return;
    const es = new EventSource(`/api/events/display/${tableId}`);
    es.onmessage = (event) => {
      const msg = JSON.parse(event.data);
      if (msg.type === "TIMER_TICK" && msg.payload.tableId === tableId) {
        setTimerState(prev => ({
          ...msg.payload,
          bookedMs: msg.payload.bookedMs ?? prev?.bookedMs ?? 0,
        }));
      }
      if (msg.type === "TABLE_UPDATE" && msg.payload.tableId === tableId) {
        const nextStatus = msg.payload.status;
        setTable(prev => prev ? { ...prev, status: nextStatus } : prev);
        setTimeOver(nextStatus === "TIME_OVER");
      }
      if (msg.type === "TIME_OVER" && msg.payload.tableId === tableId) {
        setTimeOver(true);
        setTable(prev => prev ? { ...prev, status: "TIME_OVER" } : prev);
        if (!alertedRef.current) {
          alertedRef.current = true;
          audioRef.current?.play().catch(() => {});
        }
      }
    };
    return () => es.close();
  }, [tableId]);

  if (!table) {
    return (
      <div className="table-display-page min-h-screen flex items-center justify-center p-6">
        <div className="glass p-8 text-center">
          <p className="font-display text-2xl font-bold text-text-primary mb-2">Table not found</p>
          <p className="text-sm text-text-muted">Check the display URL and try again.</p>
        </div>
      </div>
    );
  }

  const display = timerState ? formatTimerDisplay(timerState as Parameters<typeof formatTimerDisplay>[0]) : null;
  const pct = timerState ? computeRingPct(timerState.elapsedMs, timerState.bookedMs, timerState.status, table.billingMode ?? undefined) : 0;
  const isActive = ["RUNNING", "WARNING", "PAUSED"].includes(table.status);

  return (
    <div
      className="table-display-page min-h-screen flex flex-col items-center justify-center relative overflow-hidden select-none p-6"
    >
      {/* TIME_OVER overlay */}
      {timeOver && (
        <div className="relative z-10 flex flex-col items-center justify-center text-center animate-fade-in-up max-w-2xl glass p-8 md:p-12 border-danger-border">
          <div className="relative w-32 h-32 mb-6 flex items-center justify-center">
            <div className="absolute inset-0 rounded-full border-4 border-danger-border animate-ping opacity-30" />
            <span className="text-6xl" role="img" aria-label="Time Over">🛑</span>
          </div>
          <p className="text-xs uppercase tracking-[0.25em] text-danger-text mb-2">{table.name}</p>
          <h1 className="font-display text-4xl md:text-6xl font-bold text-white mb-4 leading-tight">
            Your turn is over.
          </h1>
          <p className="text-lg md:text-2xl text-danger-text max-w-lg">
            Please pay or inform the reception to continue.
          </p>
          {timerState && timerState.overrunMs > 0 && (
            <div className="mt-6 text-danger-text text-4xl font-extrabold tabular-nums">
              +{formatDuration(timerState.overrunMs)}
            </div>
          )}
        </div>
      )}

      {/* Normal display */}
      {!timeOver && (
        <div className="w-full max-w-xl glass p-8 md:p-10 text-center">
          <MiniTableHeader status={table.status} tableNumber={table.number} />

          <div className="mb-4">
            <span className="font-display text-text-muted text-sm uppercase tracking-[0.3em]">Table</span>
            <div className="display-number text-text-primary">{table.number}</div>
          </div>

          <div className={`inline-flex items-center gap-2 px-5 py-2 rounded-full border mb-8 badge-${table.status}`}>
            {table.status === "WARNING" && <span className="w-2 h-2 rounded-full bg-warning-text animate-ping" />}
            {isActive && table.status !== "WARNING" && <span className="w-2 h-2 rounded-full bg-green-400 animate-pulse" />}
            <span className="text-base font-semibold">{STATUS_LABEL[table.status] ?? table.status}</span>
          </div>

          {timerState && isActive && display && (
            <div className="flex flex-col items-center gap-5">
              <CircularProgress pct={pct} size={220} strokeWidth={12} status={table.status} label={`${pct}%`} />
              <div>
                <div className={`display-time ${display.color}`}>
                  {display.prefix}{display.value}
                </div>
                <div className="display-label text-text-secondary mt-2">{display.label}</div>
                {table.billingMode === "PER_FRAME" && timerState && (
                  <div className="mt-4 text-xl font-bold text-gold-300 tabular-nums">
                    Frame {timerState.currentFrame || 1} of {timerState.frameCount || 1}
                  </div>
                )}
              </div>
            </div>
          )}

          {table.status === "FREE" && (
            <div className="display-label text-green-300 py-4">Table available</div>
          )}
          {table.status === "RESERVED" && (
            <div className="display-label text-purple-text py-4">Table reserved</div>
          )}
          {table.status === "MAINTENANCE" && (
            <div className="display-label text-text-muted py-4">Under maintenance</div>
          )}
        </div>
      )}

      <div className="mt-6 text-center">
        <span className="font-display text-gold-300/70 text-sm tracking-[0.25em] uppercase">The Ace Lounge</span>
      </div>

      <audio ref={audioRef} src="/sounds/time-over.mp3" preload="auto" />
    </div>
  );
}
