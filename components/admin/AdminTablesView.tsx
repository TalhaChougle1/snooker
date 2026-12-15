"use client";

import { useEffect, useState, useCallback } from "react";
import { Layers, Monitor, Wrench, CheckCircle2, Play, Pause } from "lucide-react";
import AdminShell from "@/components/admin/AdminShell";
import MiniTableHeader from "@/components/ui/MiniTableHeader";
import StatusBadge from "@/components/ui/StatusBadge";
import CircularProgress, { computeRingPct } from "@/components/ui/CircularProgress";
import EmptyState from "@/components/ui/EmptyState";
import { SkeletonCard } from "@/components/ui/Skeleton";
import { useToast } from "@/components/ui/Toast";
import { formatTimerDisplay } from "@/lib/timer";

type TableData = {
  id: string; number: number; name: string; status: string;
  session: { id: string; billingMode: string; gameType: string; startedAt: string; frameCount: number; customer: { id: string; name: string } | null } | null;
  booking?: { id: string; slotStart: string; slotEnd: string; customer: { name: string } | null } | null;
  timerState: LiveTimer | null;
};
type LiveTimer = { elapsedMs: number; remainingMs: number; bookedMs: number; status: string; overrunMs: number; frameCount: number; frameDurationMs: number; currentFrame: number };

export default function AdminTablesView({ adminName }: { adminName: string }) {
  const { toast } = useToast();
  const [tables, setTables] = useState<TableData[]>([]);
  const [liveTimers, setLiveTimers] = useState<Record<string, LiveTimer>>({});
  const [loading, setLoading] = useState(true);

  const fetchTables = useCallback(async () => {
    const res = await fetch("/api/tables");
    if (res.ok) {
      setTables(await res.json());
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchTables();
    const es = new EventSource("/api/events");
    es.onmessage = (e) => {
      const msg = JSON.parse(e.data);
      if (msg.type === "TABLE_UPDATE") fetchTables();
      if (msg.type === "TIMER_TICK") {
        setLiveTimers(prev => ({
          ...prev,
          [msg.payload.tableId]: { ...msg.payload, bookedMs: msg.payload.bookedMs ?? prev[msg.payload.tableId]?.bookedMs ?? 0 },
        }));
      }
    };
    return () => es.close();
  }, [fetchTables]);

  async function toggleMaintenance(t: TableData) {
    const next = t.status === "MAINTENANCE" ? "FREE" : "MAINTENANCE";
    const res = await fetch(`/api/tables/${t.id}/status`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: next }),
    });
    if (res.ok) {
      toast(`${t.name} set to ${next === "MAINTENANCE" ? "Maintenance" : "Free"}`);
      fetchTables();
    } else {
      const d = await res.json().catch(() => ({}));
      toast(d.error ?? "Failed to update table", "error");
    }
  }

  async function handleCheckIn(bookingId: string) {
    const res = await fetch(`/api/bookings/${bookingId}/run`, { method: "POST" });
    if (res.ok) {
      toast("Reservation checked in");
      fetchTables();
    } else {
      toast("Check-in failed", "error");
    }
  }

  return (
    <AdminShell
      adminName={adminName}
      title="Tables"
      subtitle="Live floor overview, maintenance control & display screens"
      onRefresh={fetchTables}
    >
      <div className="md:hidden">
        <h2 className="font-display text-xl font-bold text-text-primary">Tables</h2>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {[0, 1, 2, 3].map(i => <SkeletonCard key={i} />)}
        </div>
      ) : tables.length === 0 ? (
        <div className="glass p-6">
          <EmptyState icon={Layers} title="No tables configured" />
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {tables.map(t => {
            const live = liveTimers[t.id] ?? t.timerState;
            const pct = live ? computeRingPct(live.elapsedMs, live.bookedMs, live.status, t.session?.billingMode) : 0;
            const display = live ? formatTimerDisplay(live as Parameters<typeof formatTimerDisplay>[0]) : null;

            return (
              <div
                key={t.id}
                className={`glass glass-hover p-5 flex flex-col justify-between h-full ${
                  t.status === "TIME_OVER" ? "animate-pulse-danger" : t.status === "WARNING" ? "animate-pulse-warning" : ""
                }`}
              >
                <div>
                  <MiniTableHeader status={t.status} tableNumber={t.number} />
                  <div className="flex items-start justify-between gap-3 mb-4">
                    <div>
                      <h3 className="font-display text-xl font-bold text-text-primary">{t.name}</h3>
                      <StatusBadge status={t.status} className="mt-1" />
                    </div>
                    {live && <CircularProgress pct={pct} size={56} status={t.status} label={`${pct}%`} />}
                  </div>

                  {display && (
                    <div className="mb-3">
                      <div className={`text-3xl font-bold tabular-nums ${display.color}`}>
                        {display.prefix}{display.value}
                      </div>
                      <div className="text-xs text-text-muted mt-0.5">{display.label}</div>
                    </div>
                  )}
                  {t.session?.billingMode === "PER_FRAME" && live && (
                    <div className="mb-3 text-sm font-semibold text-gold-300 tabular-nums">
                      Frame {live.currentFrame || 1} of {live.frameCount || t.session.frameCount}
                    </div>
                  )}

                  {t.session && (
                    <p className="text-xs text-text-secondary mb-3">
                      {t.session.customer?.name ?? "Walk-in"} · {t.session.billingMode.replace("_", " ").toLowerCase()} · {t.session.gameType.toLowerCase()}
                    </p>
                  )}

                  {t.status === "RESERVED" && t.booking && (
                    <div className="mb-3 rounded-xl bg-white/[0.04] border border-purple-700/40 px-3.5 py-2.5 text-xs">
                      <div className="font-semibold text-purple-text">{t.booking.customer?.name ?? "Reserved"}</div>
                      <div className="text-text-muted mt-0.5 tabular-nums">
                        {new Date(t.booking.slotStart).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })} –{" "}
                        {new Date(t.booking.slotEnd).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })}
                      </div>
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-2 pt-3 border-t border-white/[0.06]">
                  {t.session ? (
                    <a href={`/reception/session/${t.session.id}`} className="col-span-2 btn-primary text-xs font-semibold py-2.5 rounded-xl flex items-center justify-center gap-1.5">
                      {t.status === "PAUSED" ? <Pause size={14} /> : <Play size={14} />} Open Session & Billing
                    </a>
                  ) : t.status === "RESERVED" && t.booking ? (
                    <button type="button" onClick={() => handleCheckIn(t.booking!.id)} className="col-span-2 btn-gold text-xs py-2.5 rounded-xl flex items-center justify-center gap-1.5">
                      Check-in Reservation
                    </button>
                  ) : (
                    <a href="/reception" className="col-span-2 btn-primary text-xs font-semibold py-2.5 rounded-xl flex items-center justify-center gap-1.5">
                      <Play size={14} /> Go to Reception
                    </a>
                  )}

                  {["FREE", "MAINTENANCE"].includes(t.status) ? (
                    <button
                      type="button"
                      onClick={() => toggleMaintenance(t)}
                      className="btn-secondary text-xs py-2 rounded-xl flex items-center justify-center gap-1.5 min-h-[40px]"
                    >
                      {t.status === "MAINTENANCE" ? <><CheckCircle2 size={14} /> Set Free</> : <><Wrench size={14} /> Maintenance</>}
                    </button>
                  ) : (
                    <div className="text-xs text-text-muted flex items-center justify-center">In use</div>
                  )}

                  <a
                    href={`/display/${t.id}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn-secondary text-xs py-2 rounded-xl flex items-center justify-center gap-1.5 min-h-[40px]"
                  >
                    <Monitor size={14} /> Display
                  </a>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </AdminShell>
  );
}
