"use client";

import { useEffect, useState, useCallback } from "react";
import AceLogo from "@/components/ui/AceLogo";
import {
  Play, Pause, Square, ChevronRight, Monitor,
  Users, Clock, AlertTriangle, Wrench, Calendar,
  RefreshCw, LogOut, CalendarCheck, UtensilsCrossed
} from "lucide-react";
import StatusBadge from "@/components/ui/StatusBadge";
import CircularProgress, { computeRingPct } from "@/components/ui/CircularProgress";
import MiniTableHeader from "@/components/ui/MiniTableHeader";
import PageContainer from "@/components/ui/PageContainer";
import EmptyState from "@/components/ui/EmptyState";
import { SkeletonCard } from "@/components/ui/Skeleton";
import { useToast } from "@/components/ui/Toast";
import { formatTimerDisplay } from "@/lib/timer";
import StartSessionModal from "./StartSessionModal";
import BranchSwitcher from "@/components/operations/BranchSwitcher";
import LanguageToggle from "@/components/operations/LanguageToggle";

type SessionInfo = {
  id: string;
  billingMode: string;
  gameType: string;
  startedAt: string;
  frameCount: number;
  customer: { id: string; name: string } | null;
};

type BookingInfo = {
  id: string;
  slotStart: string;
  slotEnd: string;
  billingMode: string;
  gameType: string;
  customer: { id: string; name: string; phone: string | null } | null;
};

type TableData = {
  id: string;
  number: number;
  name: string;
  branchName?: string | null;
  type?: "STANDARD" | "VIP";
  status: string;
  session: SessionInfo | null;
  booking?: BookingInfo | null;
  timerState: LiveTimer | null;
};

type LiveTimer = { elapsedMs: number; remainingMs: number; bookedMs: number; status: string; overrunMs: number; frameCount: number; frameDurationMs: number; currentFrame: number };

type Props = { staffName: string };

const MODE_LABELS: Record<string, string> = {
  PER_FRAME: "Per Frame",
  PER_MINUTE: "Per Minute",
  PER_HOUR: "Per Hour",
};

export default function ReceptionGrid({ staffName }: Props) {
  const { toast } = useToast();
  const [tables, setTables] = useState<TableData[]>([]);
  const [liveTimers, setLiveTimers] = useState<Record<string, LiveTimer>>({});
  const [selectedTable, setSelectedTable] = useState<TableData | null>(null);
  const [showStartModal, setShowStartModal] = useState(false);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [qrPending, setQrPending] = useState<{ starts: Array<{ id: string; tableName: string }>; payments: Array<{ id: string; tableName: string; amountPaise: number }> }>({ starts: [], payments: [] });

  const fetchTables = useCallback(async () => {
    const res = await fetch("/api/tables");
    if (res.ok) {
      setTables(await res.json());
      setLoading(false);
    }
  }, []);

  const fetchQrPending = useCallback(async () => {
    const res = await fetch("/api/qr/pending");
    if (res.ok) {
      const body = await res.json();
      setQrPending({
        starts: (body.starts ?? []).map((row: { id: string; tableName: string }) => ({ id: row.id, tableName: row.tableName })),
        payments: (body.payments ?? []).map((row: { id: string; tableName: string; amountPaise: number }) => ({ id: row.id, tableName: row.tableName, amountPaise: row.amountPaise })),
      });
    }
  }, []);

  async function approveQr(type: "start" | "payment", id: string) {
    setActionLoading(`${type}-${id}`);
    const res = await fetch(`/api/qr/${type}/${id}/approve`, { method: "POST" });
    if (res.ok) {
      toast(type === "start" ? "QR start approved — timer started" : "QR payment approved");
      await Promise.all([fetchTables(), fetchQrPending()]);
    } else {
      const body = await res.json().catch(() => ({}));
      toast(body.error ?? "Approval failed", "error");
    }
    setActionLoading(null);
  }

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    fetchTables();
    fetchQrPending();
    const es = new EventSource("/api/events");
    es.onmessage = (event) => {
      const msg = JSON.parse(event.data);
      if (msg.type === "TABLE_UPDATE") fetchTables();
      if (msg.type === "TIMER_TICK") {
        setLiveTimers(prev => ({
          ...prev,
          [msg.payload.tableId]: {
            ...msg.payload,
            bookedMs: msg.payload.bookedMs ?? prev[msg.payload.tableId]?.bookedMs ?? 0,
          },
        }));
      }
    };
    return () => es.close();
  }, [fetchTables]);

  async function handleAction(sessionId: string, action: "pause" | "resume" | "end") {
    setActionLoading(sessionId + action);
    const res = await fetch(`/api/sessions/${sessionId}/${action}`, { method: "PATCH" });
    if (res.ok) {
      toast(
        action === "pause" ? "Session paused"
        : action === "resume" ? "Session resumed"
        : "Session ended — ready for billing"
      );
      await fetchTables();
    } else {
      const d = await res.json().catch(() => ({}));
      toast(d.error ?? "Action failed", "error");
    }
    setActionLoading(null);
  }

  async function handleCheckIn(bookingId: string) {
    setActionLoading(bookingId);
    const res = await fetch(`/api/bookings/${bookingId}/run`, { method: "POST" });
    if (res.ok) {
      toast("Reservation checked in — timer started");
      await fetchTables();
    } else {
      const d = await res.json().catch(() => ({}));
      toast(d.error ?? "Check-in failed", "error");
    }
    setActionLoading(null);
  }

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    window.location.href = "/login";
  }

  const activeCount = tables.filter(t => ["RUNNING", "WARNING", "TIME_OVER"].includes(t.status)).length;

  return (
    <div className="min-h-screen flex flex-col">
      {/* Header */}
      <header className="sticky top-0 z-20 glass-dark">
        <div className="max-w-[1360px] mx-auto w-full px-4 md:px-6 flex items-center justify-between gap-3 py-3">
          <div className="flex items-center gap-3 min-w-0">
            <div
              className="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0 overflow-hidden"
              style={{ background: "rgba(11,59,44,0.9)", border: "1px solid rgba(212,175,55,0.2)" }}
            >
              <AceLogo variant="mark" width={32} />
            </div>
            <div className="min-w-0">
              <span className="font-display text-lg font-bold text-text-primary block leading-tight truncate">The Ace Lounge</span>
              <span className="text-[11px] uppercase tracking-widest text-gold-300/80 hidden sm:block">Reception Desk</span>
            </div>
          </div>

          <nav className="flex items-center gap-1.5 sm:gap-2 flex-wrap justify-end" aria-label="Reception navigation">
            <BranchSwitcher />
            <LanguageToggle />
            <a
              href="/reception/customers"
              aria-label="Customers"
              className="btn-secondary flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs sm:text-sm font-medium min-h-[40px]"
            >
              <Users size={15} />
              <span className="hidden md:inline">Customers</span>
            </a>
            <a
              href="/reception/bookings"
              aria-label="Bookings"
              className="btn-secondary flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs sm:text-sm font-medium min-h-[40px]"
            >
              <Calendar size={15} />
              <span className="hidden md:inline">Bookings</span>
            </a>
            <a
              href="/reception/orders"
              aria-label="Food orders"
              className="btn-secondary flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs sm:text-sm font-medium min-h-[40px]"
            >
              <UtensilsCrossed size={15} />
              <span className="hidden md:inline">Food</span>
            </a>
            <a
              href="/reception/switch"
              className="btn-primary flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold min-h-[40px]"
            >
              <RefreshCw size={14} />
              <span>Switch staff</span>
            </a>
            <button
              type="button"
              onClick={handleLogout}
              className="btn-secondary flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-medium text-danger-text hover:border-danger-border min-h-[40px]"
            >
              <LogOut size={14} />
              <span>Logout</span>
            </button>
          </nav>
        </div>
      </header>

      <main className="flex-1">
        <PageContainer className="space-y-6">
          {/* Staff greeting */}
          <div className="glass p-4 sm:p-5 flex flex-col sm:flex-row sm:items-end justify-between gap-2">
            <div>
              <p className="text-xs uppercase tracking-[0.2em] text-gold-300/80 mb-1">Active Shift</p>
              <h1 className="font-display text-2xl md:text-3xl font-bold text-text-primary">
                Good day, <span className="text-green-300">{staffName}</span>
              </h1>
            </div>
            <p className="text-sm text-text-secondary tabular-nums">
              {activeCount} active session{activeCount === 1 ? "" : "s"} · {tables.length} tables
            </p>
          </div>

          {(qrPending.starts.length > 0 || qrPending.payments.length > 0) && (
            <section className="glass p-4 space-y-3" aria-label="QR approval queue">
              <h2 className="font-bold">QR approvals</h2>
              {qrPending.starts.map((row) => (
                <div key={row.id} className="flex items-center justify-between gap-3 rounded-xl border border-white/10 p-3">
                  <span>{row.tableName} · Start request</span>
                  <button onClick={() => approveQr("start", row.id)} className="btn-primary rounded-lg px-3 py-2" disabled={actionLoading === `start-${row.id}`}>Approve</button>
                </div>
              ))}
              {qrPending.payments.map((row) => (
                <div key={row.id} className="flex items-center justify-between gap-3 rounded-xl border border-white/10 p-3">
                  <span>{row.tableName} · ₹{(row.amountPaise / 100).toFixed(2)} awaiting approval</span>
                  <button onClick={() => approveQr("payment", row.id)} className="btn-primary rounded-lg px-3 py-2" disabled={actionLoading === `payment-${row.id}`}>Approve</button>
                </div>
              ))}
            </section>
          )}

          {/* Table grid */}
          {loading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {[0, 1, 2, 3].map(i => <SkeletonCard key={i} />)}
            </div>
          ) : tables.length === 0 ? (
            <div className="glass p-6">
              <EmptyState icon={Users} title="No tables available" description="Run the seed script to initialise lounge tables." />
            </div>
          ) : (
            <div className="space-y-7">
              {(["STANDARD", "VIP"] as const).map(type => (
                <section key={type}>
                  <h2 className={`font-display text-xl font-bold mb-3 ${type === "VIP" ? "text-gold-300" : "text-green-300"}`}>
                    {type === "VIP" ? "VIP" : "Standard"}
                  </h2>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-5 items-stretch">
              {tables.filter(table => (table.type ?? "STANDARD") === type).map(table => {
                const live = liveTimers[table.id] ?? table.timerState;
                const pct = live ? computeRingPct(live.elapsedMs, live.bookedMs, live.status, table.session?.billingMode) : 0;
                const display = live ? formatTimerDisplay(live as Parameters<typeof formatTimerDisplay>[0]) : null;

                const cardGlowClass =
                  table.status === "TIME_OVER" ? "animate-pulse-danger"
                  : table.status === "WARNING" ? "animate-pulse-warning"
                  : "";

                const borderColor =
                  table.status === "TIME_OVER" ? "rgba(220,38,38,0.65)"
                  : table.status === "WARNING" ? "rgba(180,83,9,0.65)"
                  : table.status === "RUNNING" ? "rgba(22,160,106,0.45)"
                  : table.status === "PAUSED" ? "rgba(37,99,235,0.45)"
                  : table.status === "RESERVED" ? "rgba(126,34,206,0.5)"
                  : undefined;

                return (
                  <div
                    key={table.id}
                    className={`glass glass-hover p-5 flex flex-col justify-between h-full ${cardGlowClass}`}
                    style={borderColor ? { borderColor } : undefined}
                  >
                    <div>
                      <MiniTableHeader status={table.status} tableNumber={table.number} />

                      {/* Card header */}
                      <div className="flex items-start justify-between gap-3 mb-4">
                        <div className="flex items-center gap-3 min-w-0">
                          <div className={`w-10 h-10 rounded-full flex items-center justify-center text-sm font-bold flex-shrink-0 border ${
                            table.status === "TIME_OVER" ? "bg-danger-bg border-danger-border text-danger-text"
                            : table.status === "WARNING" ? "bg-warning-bg border-warning-border text-warning-text"
                            : table.status === "RUNNING" ? "bg-green-900/60 border-green-600/60 text-green-300"
                            : table.status === "RESERVED" ? "bg-purple-bg border-purple-border text-purple-text"
                            : "bg-black/30 border-white/15 text-text-secondary"
                          }`}>
                            {table.number}
                          </div>
                          <div className="min-w-0">
                            <h2 className="font-display text-lg font-bold text-text-primary leading-tight truncate">{table.name}</h2>
                            <StatusBadge status={table.status} size="xs" className="mt-1" />
                          </div>
                        </div>
                        {live && <CircularProgress pct={pct} size={54} status={table.status} label={`${pct}%`} />}
                      </div>

                      {/* Single Large Timer + Small Label (no duplicated remaining text) */}
                      {display && (
                        <div className="mb-4">
                          <div className={`text-3xl sm:text-4xl font-bold tabular-nums leading-none ${display.color}`}>
                            {display.prefix}{display.value}
                          </div>
                          <div className="text-xs text-text-muted mt-1.5 flex items-center gap-2">
                            <span>{display.label}</span>
                            {table.status === "TIME_OVER" && (
                              <span className="inline-flex items-center gap-1 text-danger-text font-semibold">
                                <AlertTriangle size={12} /> Awaiting payment
                              </span>
                            )}
                          </div>
                        </div>
                      )}
                      {table.session?.billingMode === "PER_FRAME" && live && (
                        <div className="mb-3 text-sm font-semibold text-gold-300 tabular-nums">
                          Frame {live.currentFrame || 1} of {live.frameCount || table.session.frameCount}
                        </div>
                      )}

                      {/* Active session info */}
                      {table.session && (
                        <div className="flex items-center gap-3 text-xs text-text-secondary mb-4 flex-wrap">
                          <span className="flex items-center gap-1.5 font-medium text-text-primary">
                            <Users size={12} className="text-green-400" />
                            {table.session.customer?.name ?? "Walk-in Guest"}
                          </span>
                          <span className="flex items-center gap-1 text-text-muted">
                            <Clock size={12} />
                            {MODE_LABELS[table.session.billingMode] ?? table.session.billingMode}
                          </span>
                          <span className="text-text-muted">
                            {table.session.gameType === "DOUBLES" ? "Doubles" : "Singles"}
                          </span>
                        </div>
                      )}

                      {/* Reserved table info */}
                      {table.status === "RESERVED" && (
                        <div className="mb-4 rounded-xl bg-white/[0.04] border border-purple-700/40 p-3.5 space-y-1">
                          <div className="flex items-center gap-2 text-xs font-semibold text-purple-text">
                            <CalendarCheck size={14} />
                            <span>{table.booking?.customer?.name ?? "Reserved Guest"}</span>
                          </div>
                          {table.booking ? (
                            <div className="text-xs text-text-secondary tabular-nums">
                              Slot:{" "}
                              {new Date(table.booking.slotStart).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })}
                              {" – "}
                              {new Date(table.booking.slotEnd).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })}
                              {" · "}
                              {MODE_LABELS[table.booking.billingMode] ?? table.booking.billingMode}
                            </div>
                          ) : (
                            <div className="text-xs text-text-muted">Ready for guest check-in</div>
                          )}
                        </div>
                      )}

                      {table.status === "FREE" && (
                        <div className="mb-4 text-xs text-text-muted">
                          Table clean and ready for players
                        </div>
                      )}

                      {table.status === "MAINTENANCE" && (
                        <div className="mb-4 flex items-center gap-2 text-xs text-text-muted">
                          <Wrench size={14} /> Under maintenance — unavailable
                        </div>
                      )}
                    </div>

                    {/* Consistent 2-column button grid: primary full-width, secondary row */}
                    <div className="grid grid-cols-2 gap-2.5 pt-3 border-t border-white/[0.06]">
                      {table.status === "FREE" && (
                        <>
                          <button
                            type="button"
                            onClick={() => { setSelectedTable(table); setShowStartModal(true); }}
                            className="col-span-2 btn-primary flex items-center justify-center gap-2 py-3 rounded-xl font-semibold text-sm"
                          >
                            <Play size={15} /> Start Session
                          </button>
                          <a
                            href="/reception/bookings"
                            title="View upcoming bookings"
                            className="btn-secondary flex items-center justify-center gap-1.5 py-2.5 rounded-xl text-xs font-medium"
                          >
                            <Calendar size={14} /> Bookings
                          </a>
                          <a
                            href={`/display/${table.id}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            title="Open table display screen"
                            aria-label={`Open display screen for ${table.name}`}
                            className="btn-secondary flex items-center justify-center gap-1.5 py-2.5 rounded-xl text-xs font-medium"
                          >
                            <Monitor size={14} /> Display
                          </a>
                        </>
                      )}

                      {table.status === "RESERVED" && (
                        <>
                          {table.booking ? (
                            <button
                              type="button"
                              disabled={actionLoading !== null}
                              onClick={() => handleCheckIn(table.booking!.id)}
                              className="col-span-2 btn-gold flex items-center justify-center gap-2 py-3 rounded-xl text-sm disabled:opacity-50"
                            >
                              <CalendarCheck size={15} /> Check-in
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => { setSelectedTable(table); setShowStartModal(true); }}
                              className="col-span-2 btn-gold flex items-center justify-center gap-2 py-3 rounded-xl text-sm"
                            >
                              <Play size={15} /> Start Walk-in
                            </button>
                          )}
                          <a
                            href="/reception/bookings"
                            title="Manage bookings"
                            className="btn-secondary flex items-center justify-center gap-1.5 py-2.5 rounded-xl text-xs font-medium"
                          >
                            <Calendar size={14} /> Bookings
                          </a>
                          <a
                            href={`/display/${table.id}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            title="Open table display screen"
                            aria-label={`Open display screen for ${table.name}`}
                            className="btn-secondary flex items-center justify-center gap-1.5 py-2.5 rounded-xl text-xs font-medium"
                          >
                            <Monitor size={14} /> Display
                          </a>
                        </>
                      )}

                      {table.status === "RUNNING" && table.session && (
                        <>
                          <a
                            href={`/reception/session/${table.session.id}`}
                            className="col-span-2 btn-primary flex items-center justify-center gap-2 py-3 rounded-xl font-semibold text-sm"
                          >
                            Manage & Bill <ChevronRight size={15} />
                          </a>
                          <button
                            type="button"
                            onClick={() => handleAction(table.session!.id, "pause")}
                            disabled={actionLoading !== null}
                            title="Pause timer"
                            className="flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-info-bg border border-info-border text-info-text text-xs font-semibold hover:brightness-110 transition disabled:opacity-50"
                          >
                            <Pause size={14} /> Pause
                          </button>
                          <div className="grid grid-cols-2 gap-2">
                            <button
                              type="button"
                              onClick={() => handleAction(table.session!.id, "end")}
                              disabled={actionLoading !== null}
                              title="End session"
                              aria-label={`End session on ${table.name}`}
                              className="flex items-center justify-center rounded-xl bg-danger-bg border border-danger-border text-danger-text hover:brightness-110 transition disabled:opacity-50"
                            >
                              <Square size={14} />
                            </button>
                            <a
                              href={`/display/${table.id}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              title="Open table display screen"
                              aria-label={`Open display screen for ${table.name}`}
                              className="btn-secondary flex items-center justify-center rounded-xl"
                            >
                              <Monitor size={14} />
                            </a>
                          </div>
                        </>
                      )}

                      {table.status === "PAUSED" && table.session && (
                        <>
                          <button
                            type="button"
                            onClick={() => handleAction(table.session!.id, "resume")}
                            disabled={actionLoading !== null}
                            className="col-span-2 btn-primary flex items-center justify-center gap-2 py-3 rounded-xl font-semibold text-sm"
                          >
                            <Play size={15} /> Resume Session
                          </button>
                          <a
                            href={`/reception/session/${table.session.id}`}
                            title="Session detail & billing"
                            className="btn-secondary flex items-center justify-center gap-1.5 py-2.5 rounded-xl text-xs font-medium"
                          >
                            Detail <ChevronRight size={14} />
                          </a>
                          <a
                            href={`/display/${table.id}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            title="Open table display screen"
                            aria-label={`Open display screen for ${table.name}`}
                            className="btn-secondary flex items-center justify-center gap-1.5 py-2.5 rounded-xl text-xs font-medium"
                          >
                            <Monitor size={14} /> Display
                          </a>
                        </>
                      )}

                      {(table.status === "TIME_OVER" || table.status === "WARNING") && table.session && (
                        <>
                          <a
                            href={`/reception/session/${table.session.id}`}
                            className={`col-span-2 flex items-center justify-center gap-2 py-3 rounded-xl font-semibold text-sm transition ${
                              table.status === "TIME_OVER"
                                ? "bg-danger-bg border border-danger-border text-danger-text hover:brightness-110"
                                : "bg-warning-bg border border-warning-border text-warning-text hover:brightness-110"
                            }`}
                          >
                            {table.status === "TIME_OVER" ? (
                              <><AlertTriangle size={15} /> Pay / Extend</>
                            ) : (
                              <><Clock size={15} /> Manage Session</>
                            )}
                          </a>
                          <button
                            type="button"
                            onClick={() => handleAction(table.session!.id, "pause")}
                            disabled={actionLoading !== null}
                            title="Pause timer"
                            className="btn-secondary flex items-center justify-center gap-1.5 py-2.5 rounded-xl text-xs font-medium"
                          >
                            <Pause size={14} /> Pause
                          </button>
                          <a
                            href={`/display/${table.id}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            title="Open table display screen"
                            aria-label={`Open display screen for ${table.name}`}
                            className="btn-secondary flex items-center justify-center gap-1.5 py-2.5 rounded-xl text-xs font-medium"
                          >
                            <Monitor size={14} /> Display
                          </a>
                        </>
                      )}

                      {table.status === "MAINTENANCE" && (
                        <a
                          href={`/display/${table.id}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          title="Open table display screen"
                          className="col-span-2 btn-secondary flex items-center justify-center gap-2 py-2.5 rounded-xl text-xs font-medium"
                        >
                          <Monitor size={14} /> Open Display
                        </a>
                      )}
                    </div>
                  </div>
                );
              })}
                  </div>
                </section>
              ))}
            </div>
          )}
        </PageContainer>
      </main>

      {showStartModal && selectedTable && (
        <StartSessionModal
          table={selectedTable}
          onClose={() => setShowStartModal(false)}
          onStarted={() => {
            setShowStartModal(false);
            toast(`Session started on ${selectedTable.name}`);
            fetchTables();
          }}
        />
      )}
    </div>
  );
}
