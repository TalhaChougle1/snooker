"use client";

import { useEffect, useState, useCallback } from "react";
import {
  TrendingUp, Layers, CreditCard, CalendarDays, Clock, Users,
  Activity, Settings, Tablets, ArrowRight, AlertTriangle, CheckCircle2
} from "lucide-react";
import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer
} from "recharts";
import AdminShell from "@/components/admin/AdminShell";
import KPICard from "@/components/ui/KPICard";
import AlertBanner from "@/components/ui/AlertBanner";
import StatusBadge from "@/components/ui/StatusBadge";
import CircularProgress, { computeRingPct } from "@/components/ui/CircularProgress";
import MiniTableHeader from "@/components/ui/MiniTableHeader";
import EmptyState from "@/components/ui/EmptyState";
import { SkeletonCard } from "@/components/ui/Skeleton";
import { useToast } from "@/components/ui/Toast";
import { formatTimerDisplay } from "@/lib/timer";

type Alert = {
  id: string; type: string; message: string; relatedId?: string;
  createdAt: string; acknowledgedAt: string | null;
};
type SessionInfo = {
  id: string; billingMode: string; gameType: string; startedAt: string; frameCount: number;
  customer: { id: string; name: string } | null;
};
type BookingInfo = {
  id: string; slotStart: string; slotEnd: string; billingMode: string; gameType: string;
  customer: { id: string; name: string; phone: string | null } | null;
};
type TableData = {
  id: string; number: number; name: string; status: string; type?: "STANDARD" | "VIP";
  session: SessionInfo | null;
  booking?: BookingInfo | null;
  timerState: LiveTimer | null;
};
type LiveTimer = { elapsedMs: number; remainingMs: number; bookedMs: number; status: string; overrunMs: number; frameCount: number; frameDurationMs: number; currentFrame: number };
type RevEntry = { date: string; totalPaise: number; sessionCount: number };
type HeatmapRow = { tableId: string; tableNumber: number; tableName: string; hours: { hour: number; count: number }[] };
type ActivityItem = { id: string; action: string; detail: string; createdAt: string; actor: { name: string } };
type UpcomingBooking = { id: string; slotStart: string; slotEnd: string; status: string; table: { name: string }; customer: { name: string } };
type DueCustomer = { id: string; name: string; balancePaise: number; limitPaise: number };

const ACTION_LABELS: Record<string, string> = {
  LOGIN: "Signed in", LOGIN_FAILED: "Failed sign-in", LOGOUT: "Signed out",
  SESSION_START: "Session started", SESSION_PAUSE: "Session paused", SESSION_RESUME: "Session resumed",
  SESSION_END: "Session ended", SESSION_EXTEND: "Session extended", SESSION_VOID: "Session voided",
  PAYMENT_TAKEN: "Payment taken", CREDIT_ISSUED: "Credit given", CREDIT_REPAYMENT: "Repayment",
  WRONG_CREDIT_PASSWORD: "Wrong credit password", CREDIT_LOCKED: "Credit locked",
  BOOKING_CREATED: "Booking created", BOOKING_CANCELLED: "Booking cancelled", RATE_CHANGED: "Rates updated",
};

function formatINR(p: number) {
  return `₹${(p / 100).toLocaleString("en-IN", { maximumFractionDigits: 0 })}`;
}

function formatINRAxis(p: number) {
  return `₹${Math.round(p / 100).toLocaleString("en-IN")}`;
}

function RevenueTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: Array<{ payload?: { fullDate?: string; revenue?: number; sessionCount?: number } }>;
}) {
  if (!active || !payload?.length) return null;
  const item = payload[0]?.payload as { fullDate?: string; revenue?: number; sessionCount?: number } | undefined;
  if (!item) return null;
  return (
    <div className="glass px-4 py-3 text-sm min-w-[165px]">
      <p className="text-text-secondary text-xs mb-1">{item.fullDate}</p>
      <p className="text-green-300 font-bold tabular-nums text-base">{formatINR(item.revenue ?? 0)}</p>
      <p className="text-text-muted text-xs mt-0.5 tabular-nums">
        {item.sessionCount ?? 0} session{(item.sessionCount ?? 0) === 1 ? "" : "s"}
      </p>
    </div>
  );
}

export default function AdminDashboard({ adminName }: { adminName: string }) {
  const { toast } = useToast();
  const [tables, setTables] = useState<TableData[]>([]);
  const [alerts, setAlerts] = useState<Alert[]>([]);
  const [liveTimers, setLiveTimers] = useState<Record<string, LiveTimer>>({});
  const [revenueData, setRevenueData] = useState<RevEntry[]>([]);
  const [heatmap, setHeatmap] = useState<HeatmapRow[]>([]);
  const [revDays, setRevDays] = useState(7);
  const [kpis, setKpis] = useState({ revenue: 0, creditOut: 0, bookingsToday: 0, creditToday: 0 });
  const [qrPending, setQrPending] = useState({ startCount: 0, paymentCount: 0 });
  const [recentActivity, setRecentActivity] = useState<ActivityItem[]>([]);
  const [dues, setDues] = useState<DueCustomer[]>([]);
  const [upcomingBookings, setUpcomingBookings] = useState<UpcomingBooking[]>([]);
  const [tablesLoading, setTablesLoading] = useState(true);
  const [chartsLoading, setChartsLoading] = useState(true);
  const [lowStockCount, setLowStockCount] = useState(0);

  const fetchTables = useCallback(async () => {
    const res = await fetch("/api/tables");
    if (res.ok) {
      setTables(await res.json());
      setTablesLoading(false);
    }
  }, []);

  const fetchDashboardData = useCallback(async (days = 7) => {
    setChartsLoading(true);
    const [rev, credit, bookings, alertList, act, qr, lowStock] = await Promise.all([
      fetch(`/api/admin/revenue?days=${days}`).then(r => r.ok ? r.json() : null),
      fetch("/api/admin/credit-ledger").then(r => r.ok ? r.json() : null),
      fetch("/api/bookings").then(r => r.ok ? r.json() : null),
      fetch("/api/admin/alerts").then(r => r.ok ? r.json() : null),
      fetch("/api/admin/activity?page=1&pageSize=6").then(r => r.ok ? r.json() : null),
      fetch("/api/qr/pending").then(r => r.ok ? r.json() : null),
      fetch("/api/stock?report=reorder").then(r => r.ok ? r.json() : null),
    ]);
    if (qr) setQrPending({ startCount: qr.startCount ?? 0, paymentCount: qr.paymentCount ?? 0 });
    if (Array.isArray(lowStock)) setLowStockCount(lowStock.length);

    if (rev?.daily) {
      setRevenueData(rev.daily);
      setHeatmap(rev.heatmap ?? []);
      setKpis(k => ({ ...k, revenue: rev.daily.slice(-1)[0]?.totalPaise ?? 0 }));
    }
    setChartsLoading(false);

    if (credit?.balances) {
      const balances = credit.balances as Record<string, number>;
      const limitPaise = (credit.limitPaise as number) ?? 200_000;
      const out = Object.values(balances).reduce((s, v) => s + (v > 0 ? v : 0), 0);
      const todayStr = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
      const entries = (credit.entries ?? []) as { amountPaise: number; createdAt: string; customerId: string; customer: { id: string; name: string } }[];
      const creditToday = entries
        .filter(e => e.amountPaise > 0 && new Date(e.createdAt).toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" }) === todayStr)
        .reduce((s, e) => s + e.amountPaise, 0);

      setKpis(k => ({ ...k, creditOut: out, creditToday }));

      // Build sorted dues list
      const nameMap = new Map<string, string>();
      for (const e of entries) {
        if (e.customer?.name) nameMap.set(e.customerId, e.customer.name);
      }
      const dueRows: DueCustomer[] = Object.entries(balances)
        .filter(([, v]) => v > 0)
        .map(([id, v]) => ({ id, name: nameMap.get(id) ?? "Customer", balancePaise: v, limitPaise }))
        .sort((a, b) => b.balancePaise - a.balancePaise)
        .slice(0, 5);
      setDues(dueRows);
    }

    if (Array.isArray(bookings)) {
      const todayStr = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
      const todayCount = bookings.filter((b: { slotStart: string }) =>
        new Date(b.slotStart).toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" }) === todayStr
      ).length;
      setKpis(k => ({ ...k, bookingsToday: todayCount }));
      const upcoming = (bookings as UpcomingBooking[])
        .filter(b => b.status === "CONFIRMED" && new Date(b.slotEnd) >= new Date())
        .slice(0, 5);
      setUpcomingBookings(upcoming);
    }

    if (Array.isArray(alertList)) setAlerts(alertList);
    if (act?.logs) setRecentActivity(act.logs);
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    fetchTables();
    fetchDashboardData(revDays);
    const es = new EventSource("/api/events");
    es.onmessage = (e) => {
      const msg = JSON.parse(e.data);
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
      if (msg.type === "ALERT") setAlerts(prev => [msg.payload, ...prev.slice(0, 19)]);
    };
    return () => es.close();
  }, [fetchTables, fetchDashboardData, revDays]);

  async function handleDismissAlert(id: string) {
    const res = await fetch(`/api/admin/alerts/${id}/ack`, { method: "PATCH" });
    if (res.ok) {
      setAlerts(prev => prev.filter(a => a.id !== id));
      toast("Alert dismissed", "info");
    }
  }

  async function handleCheckIn(bookingId: string) {
    const res = await fetch(`/api/bookings/${bookingId}/run`, { method: "POST" });
    if (res.ok) {
      toast("Reservation checked in and table started");
      fetchTables();
    } else {
      const d = await res.json().catch(() => ({}));
      toast(d.error ?? "Failed to check in", "error");
    }
  }

  const activeTables = tables.filter(t => ["RUNNING", "WARNING", "TIME_OVER"].includes(t.status)).length;
  const timeOverUnpaid = tables.filter(t => t.status === "TIME_OVER").length;

  const chartData = revenueData.map(d => {
    const dt = new Date(`${d.date}T12:00:00+05:30`);
    return {
      date: revDays <= 7
        ? dt.toLocaleDateString("en-IN", { weekday: "short", day: "numeric" })
        : dt.toLocaleDateString("en-IN", { day: "numeric", month: "short" }),
      fullDate: dt.toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short", year: "numeric" }),
      revenue: d.totalPaise,
      sessionCount: d.sessionCount,
    };
  });

  const maxHeat = Math.max(1, ...heatmap.flatMap(r => r.hours.map(h => h.count)));

  return (
    <AdminShell
      adminName={adminName}
      title="Dashboard"
      subtitle={`Live floor & revenue overview · ${new Date().toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long" })}`}
      alertCount={alerts.length}
      onRefresh={() => { fetchTables(); fetchDashboardData(revDays); toast("Dashboard refreshed", "info"); }}
    >
      {/* 1. Greeting */}
      <section aria-label="Greeting" className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs uppercase tracking-[0.2em] text-gold-300/80 mb-1">Super Admin Console</p>
          <h2 className="font-display text-2xl md:text-3xl font-bold text-text-primary">
            Welcome back, <span className="text-green-300">{adminName}</span>
          </h2>
          <p className="text-sm text-text-secondary mt-1">
            {activeTables} of {tables.length} tables active · {alerts.length} alert{alerts.length === 1 ? "" : "s"} needing attention
          </p>
        </div>
        <div className="flex gap-2.5 flex-wrap">
          <a href="/reception" className="btn-primary px-4 py-2.5 rounded-xl text-sm font-semibold inline-flex items-center gap-2">
            <Tablets size={16} /> Open Reception
          </a>
          <a href="/admin/settings" className="btn-secondary px-4 py-2.5 rounded-xl text-sm font-medium inline-flex items-center gap-2">
            <Settings size={16} /> Configure Rates
          </a>
        </div>
      </section>

      {/* 2. 6 KPI Cards */}
      <section aria-label="Key metrics">
        <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-4">
          <KPICard
            label="Revenue today"
            value={formatINR(kpis.revenue)}
            numericValue={kpis.revenue}
            formatValue={formatINR}
            accent="gold"
            sparkline={revenueData.slice(-7).map(d => d.totalPaise)}
          />
          <KPICard
            label="Active tables"
            value={String(activeTables)}
            numericValue={activeTables}
            formatValue={n => String(n)}
            subtext={`of ${tables.length} tables`}
            accent="green"
          />
          <KPICard
            label="Outstanding credit"
            value={formatINR(kpis.creditOut)}
            numericValue={kpis.creditOut}
            formatValue={formatINR}
            accent={kpis.creditOut > 100000 ? "red" : "amber"}
          />
          <KPICard
            label="Bookings today"
            value={String(kpis.bookingsToday)}
            numericValue={kpis.bookingsToday}
            formatValue={n => String(n)}
            accent="green"
          />
          <KPICard
            label="Time Over unpaid"
            value={String(timeOverUnpaid)}
            numericValue={timeOverUnpaid}
            formatValue={n => String(n)}
            accent={timeOverUnpaid > 0 ? "red" : "green"}
          />
          <KPICard
            label="Credit given today"
            value={formatINR(kpis.creditToday)}
            numericValue={kpis.creditToday}
            formatValue={formatINR}
            accent="amber"
          />
          <KPICard label="QR start requests" value={String(qrPending.startCount)} numericValue={qrPending.startCount} formatValue={n => String(n)} accent={qrPending.startCount > 0 ? "amber" : "green"} />
          <KPICard label="QR payments awaiting" value={String(qrPending.paymentCount)} numericValue={qrPending.paymentCount} formatValue={n => String(n)} accent={qrPending.paymentCount > 0 ? "amber" : "green"} />
          <KPICard label="Low stock" value={String(lowStockCount)} numericValue={lowStockCount} formatValue={n => String(n)} accent={lowStockCount > 0 ? "amber" : "green"} />
        </div>
      </section>

      {/* 3. Alerts */}
      <section id="alerts" aria-label="Alerts">
        <AlertBanner
          alerts={alerts}
          onDismiss={handleDismissAlert}
          onView={(a) => {
            if (a.type === "CREDIT_NEAR_LIMIT") window.location.href = "/admin/credit-ledger";
            else if (a.type === "WRONG_CREDIT_PASSWORD") window.location.href = "/admin/activity";
            else window.location.href = "/admin/tables";
          }}
        />
      </section>

      {/* 4. Live Tables */}
      <section aria-label="Live tables">
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-display text-lg font-bold text-text-primary">Live Tables</h2>
          <a href="/admin/tables" className="text-xs text-green-300 hover:text-green-200 inline-flex items-center gap-1 min-h-0">
            Manage tables <ArrowRight size={13} />
          </a>
        </div>
        {tablesLoading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {[0, 1, 2, 3].map(i => <SkeletonCard key={i} />)}
          </div>
        ) : tables.length === 0 ? (
          <EmptyState icon={Layers} title="No tables found" description="Tables will appear once seeded." />
        ) : (
          <div className="space-y-6">
            {(["STANDARD", "VIP"] as const).map(type => (
              <section key={type}>
                <h3 className={`font-display text-lg font-bold mb-3 ${type === "VIP" ? "text-gold-300" : "text-green-300"}`}>
                  {type === "VIP" ? "VIP" : "Standard"}
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {tables.filter(t => (t.type ?? "STANDARD") === type).map(t => {
              const live = liveTimers[t.id] ?? t.timerState;
              const pct = live ? computeRingPct(live.elapsedMs, live.bookedMs, live.status, t.session?.billingMode) : 0;
              const display = live ? formatTimerDisplay(live as Parameters<typeof formatTimerDisplay>[0]) : null;

              return (
                <div
                  key={t.id}
                  className={[
                    "glass glass-hover p-5 flex flex-col justify-between h-full min-w-0",
                    t.status === "TIME_OVER" ? "animate-pulse-danger" : "",
                    t.status === "WARNING" ? "animate-pulse-warning" : "",
                  ].join(" ")}
                  style={{
                    borderColor:
                      t.status === "TIME_OVER" ? "rgba(220,38,38,0.65)"
                      : t.status === "WARNING" ? "rgba(180,83,9,0.65)"
                      : t.status === "RUNNING" ? "rgba(22,160,106,0.45)"
                      : t.status === "RESERVED" ? "rgba(126,34,206,0.5)"
                      : undefined,
                  }}
                >
                  <div>
                    <MiniTableHeader status={t.status} tableNumber={t.number} />

                    <div className="flex items-start justify-between gap-2 mb-3">
                      <div className="min-w-0">
                        <h3 className="font-semibold text-text-primary truncate">{t.name}</h3>
                        <StatusBadge status={t.status} className="mt-1" />
                      </div>
                      {live && <CircularProgress pct={pct} size={50} status={t.status} label={`${pct}%`} />}
                    </div>

                    {display && (
                      <div className="mb-3">
                        <div className={`text-2xl font-bold tabular-nums leading-tight ${display.color}`}>
                          {display.prefix}{display.value}
                        </div>
                        <div className="text-xs text-text-muted">{display.label}</div>
                      </div>
                    )}
                    {t.session?.billingMode === "PER_FRAME" && live && (
                      <div className="mb-3 text-sm font-semibold text-gold-300 tabular-nums">
                        Frame {live.currentFrame || 1} of {live.frameCount || t.session.frameCount}
                      </div>
                    )}

                    {t.session?.customer && (
                      <div className="text-xs text-text-secondary mb-2 truncate">
                        {t.session.customer.name} · {t.session.gameType === "DOUBLES" ? "Doubles" : "Singles"}
                      </div>
                    )}

                    {t.status === "RESERVED" && t.booking && (
                      <div className="mb-3 rounded-xl bg-white/[0.04] border border-[rgba(126,34,206,0.35)] px-3 py-2 text-xs">
                        <div className="font-semibold text-purple-text truncate">
                          {t.booking.customer?.name ?? "Reserved Guest"}
                        </div>
                        <div className="text-text-muted mt-0.5 tabular-nums">
                          {new Date(t.booking.slotStart).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })} –{" "}
                          {new Date(t.booking.slotEnd).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })}
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="flex gap-2 mt-3 pt-2 border-t border-white/[0.06]">
                    {["RUNNING", "WARNING", "TIME_OVER", "PAUSED"].includes(t.status) && t.session && (
                      <a
                        href={`/reception/session/${t.session.id}`}
                        className={`flex-1 text-center text-xs font-semibold py-2.5 px-3 rounded-xl transition flex items-center justify-center min-h-[40px] ${
                          t.status === "TIME_OVER"
                            ? "bg-danger-bg border border-danger-border text-danger-text hover:brightness-110"
                            : "btn-secondary"
                        }`}
                      >
                        {t.status === "TIME_OVER" ? "Collect Payment" : "Manage →"}
                      </a>
                    )}
                    {t.status === "RESERVED" && t.booking && (
                      <button
                        type="button"
                        onClick={() => handleCheckIn(t.booking!.id)}
                        className="flex-1 btn-gold text-xs py-2.5 px-3 rounded-xl flex items-center justify-center min-h-[40px]"
                      >
                        Check-in
                      </button>
                    )}
                    {t.status === "FREE" && (
                      <a
                        href="/reception"
                        className="flex-1 btn-primary text-center text-xs font-semibold py-2.5 px-3 rounded-xl flex items-center justify-center min-h-[40px]"
                      >
                        Start
                      </a>
                    )}
                    {t.status === "MAINTENANCE" && (
                      <span className="flex-1 text-xs text-text-muted flex items-center">Maintenance</span>
                    )}
                    <a
                      href={`/display/${t.id}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn-secondary text-xs py-2 px-3 rounded-xl flex items-center justify-center min-h-[40px] min-w-[40px]"
                      title="Open table display"
                      aria-label={`Open display for ${t.name}`}
                    >
                      📺
                    </a>
                  </div>
                </div>
              );
            })}
                </div>
              </section>
            ))}
          </div>
        )}
      </section>

      {/* 5. Revenue Chart + Table Utilisation Heatmap */}
      <section aria-label="Revenue and table utilisation" className="grid grid-cols-1 xl:grid-cols-12 gap-6 min-w-0">
        {/* Revenue chart (7 cols) */}
        <div className="xl:col-span-7 glass overflow-hidden p-5 min-w-0">
          <div className="flex items-center justify-between gap-3 mb-4">
            <div className="min-w-0">
              <h2 className="font-display text-lg font-bold text-text-primary">Revenue</h2>
              <p className="text-xs text-text-muted">Daily verified collections</p>
            </div>
            <div className="flex gap-1 bg-black/30 p-1 rounded-xl border border-[rgba(212,175,55,0.14)] flex-shrink-0">
              {[7, 30].map(d => (
                <button
                  key={d}
                  type="button"
                  onClick={() => setRevDays(d)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition min-h-0 min-w-[44px] ${
                    revDays === d
                      ? "bg-green-700/70 text-green-200 border border-green-500/40"
                      : "text-text-muted hover:text-text-primary"
                  }`}
                >
                  {d}d
                </button>
              ))}
            </div>
          </div>

          {chartsLoading ? (
            <div className="h-[320px] bg-white/5 animate-pulse rounded-xl" />
          ) : chartData.length === 0 || chartData.every(d => d.revenue === 0) ? (
            <EmptyState
              icon={TrendingUp}
              title="No revenue data"
              description="Paid sessions will appear here."
              action={<a href="/reception" className="btn-primary px-4 py-2 rounded-xl text-xs font-semibold">Go to Reception</a>}
            />
          ) : (
            <div className="w-full min-w-0 h-[320px]">
              <ResponsiveContainer width="100%" height={320}>
                <AreaChart data={chartData} margin={{ top: 14, right: 16, left: 4, bottom: 8 }}>
                  <defs>
                    <linearGradient id="rev-fill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#16A06A" stopOpacity={0.45} />
                      <stop offset="100%" stopColor="#16A06A" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" vertical={false} />
                  <XAxis
                    dataKey="date"
                    tick={{ fill: "#B8C7BC", fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                    height={36}
                    tickMargin={14}
                    minTickGap={revDays > 7 ? 24 : 8}
                  />
                  <YAxis
                    tickFormatter={formatINRAxis}
                    tick={{ fill: "#B8C7BC", fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                    width={56}
                    tickCount={4}
                  />
                  <Tooltip content={<RevenueTooltip />} cursor={{ stroke: "rgba(212,175,55,0.3)", strokeWidth: 1 }} />
                  <Area
                    type="monotone"
                    dataKey="revenue"
                    stroke="#22C77E"
                    strokeWidth={2.2}
                    fill="url(#rev-fill)"
                    dot={revDays <= 7 ? { fill: "#22C77E", r: 3.5, strokeWidth: 0 } : false}
                    activeDot={{ fill: "#4DD9A0", r: 5, strokeWidth: 2, stroke: "#061C14" }}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        {/* Table Utilisation Heatmap (5 cols) */}
        <div className="xl:col-span-5 glass overflow-hidden p-5 min-w-0 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="font-display text-lg font-bold text-text-primary">Table Utilisation</h2>
                <p className="text-xs text-text-muted">Sessions by hour ({revDays}d · IST)</p>
              </div>
              <span className="text-[11px] text-text-muted">10am – 10pm</span>
            </div>

            {heatmap.length === 0 ? (
              <EmptyState icon={Clock} title="No utilisation data" description="Session hours will populate here." />
            ) : (
              <div
                className="space-y-3 overflow-x-auto pb-1"
                tabIndex={0}
                role="region"
                aria-label="Table utilization heatmap"
              >
                <div className="min-w-[340px]">
                  <div className="grid grid-cols-[64px_repeat(13,minmax(0,1fr))] gap-1 mb-2 text-[10px] text-text-muted text-center">
                    <div />
                    {heatmap[0]?.hours.map(h => (
                      <div key={h.hour} className="tabular-nums">{h.hour % 2 === 0 ? h.hour : ""}</div>
                    ))}
                  </div>
                  {heatmap.map(row => (
                    <div key={row.tableId} className="grid grid-cols-[64px_repeat(13,minmax(0,1fr))] gap-1 items-center mb-1.5">
                      <span className="text-xs font-medium text-text-secondary truncate pr-1">{row.tableName}</span>
                      {row.hours.map(cell => {
                        const intensity = cell.count / maxHeat;
                        const bg =
                          cell.count === 0
                            ? "rgba(255,255,255,0.04)"
                            : intensity > 0.7
                            ? "rgba(34,199,126,0.78)"
                            : intensity > 0.4
                            ? "rgba(22,160,106,0.48)"
                            : "rgba(15,123,79,0.28)";
                        return (
                          <div
                            key={cell.hour}
                            title={`${row.tableName} · ${cell.hour}:00 — ${cell.count} sessions`}
                            className="h-7 rounded-md border border-white/[0.05] transition-transform hover:scale-105"
                            style={{ background: bg }}
                          />
                        );
                      })}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div className="flex items-center justify-between text-[11px] text-text-muted pt-3 mt-2 border-t border-white/[0.06]">
            <span>Peak hours: 18:00 – 22:00</span>
            <div className="flex items-center gap-1.5">
              <span>Low</span>
              <span className="w-3 h-3 rounded bg-white/[0.05]" />
              <span className="w-3 h-3 rounded bg-[rgba(15,123,79,0.3)]" />
              <span className="w-3 h-3 rounded bg-[rgba(22,160,106,0.55)]" />
              <span className="w-3 h-3 rounded bg-[rgba(34,199,126,0.8)]" />
              <span>Peak</span>
            </div>
          </div>
        </div>
      </section>

      {/* 6. Activity Feed + Outstanding Dues + Upcoming Bookings */}
      <section aria-label="Operational feeds" className="grid grid-cols-1 lg:grid-cols-3 gap-6 min-w-0">
        {/* Recent Activity Feed */}
        <div className="glass p-5 min-w-0 flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-display text-base font-bold text-text-primary flex items-center gap-2">
              <Activity size={16} className="text-green-400" /> Recent Activity
            </h2>
            <a href="/admin/activity" className="text-xs text-green-300 hover:text-green-200 min-h-0">View all →</a>
          </div>
          {recentActivity.length === 0 ? (
            <EmptyState icon={Activity} title="No activity yet" />
          ) : (
            <div className="space-y-3">
              {recentActivity.map(item => (
                <div key={item.id} className="flex items-start gap-3 pb-2.5 border-b border-white/[0.05] last:border-0 last:pb-0">
                  <div className="w-7 h-7 rounded-full bg-green-900/60 border border-green-700/50 flex items-center justify-center text-[11px] font-bold text-green-300 flex-shrink-0">
                    {item.actor?.name?.charAt(0) ?? "?"}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-semibold text-text-primary truncate">
                      {item.actor?.name} · <span className="text-green-300 font-medium">{ACTION_LABELS[item.action] ?? item.action}</span>
                    </div>
                    <div className="text-xs text-text-muted truncate">{item.detail}</div>
                  </div>
                  <span className="text-[11px] text-text-muted tabular-nums flex-shrink-0">
                    {new Date(item.createdAt).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Outstanding Dues */}
        <div className="glass p-5 min-w-0 flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-display text-base font-bold text-text-primary flex items-center gap-2">
              <CreditCard size={16} className="text-gold-400" /> Outstanding Dues
            </h2>
            <a href="/admin/credit-ledger" className="text-xs text-green-300 hover:text-green-200 min-h-0">Full ledger →</a>
          </div>
          {dues.length === 0 ? (
            <EmptyState icon={CheckCircle2} title="All clear" description="No customers currently owe credit." />
          ) : (
            <div className="space-y-3">
              {dues.map(d => {
                const pct = Math.min(100, Math.round((d.balancePaise / d.limitPaise) * 100));
                const nearLimit = pct >= 90;
                return (
                  <div key={d.id} className="pb-2.5 border-b border-white/[0.05] last:border-0 last:pb-0">
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <span className="text-xs font-semibold text-text-primary truncate">{d.name}</span>
                      <div className="flex items-center gap-1.5 flex-shrink-0">
                        {nearLimit && (
                          <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-danger-bg border border-gold-500/60 text-gold-300">
                            Near limit
                          </span>
                        )}
                        <span className="text-xs font-bold tabular-nums text-danger-text">{formatINR(d.balancePaise)}</span>
                      </div>
                    </div>
                    <div className="h-1.5 w-full bg-black/40 rounded-full overflow-hidden">
                      <div
                        className="h-full rounded-full"
                        style={{
                          width: `${pct}%`,
                          background: nearLimit ? "#FCA5A5" : pct >= 70 ? "#FDE68A" : "#22C77E",
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Upcoming Bookings */}
        <div className="glass p-5 min-w-0 flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-display text-base font-bold text-text-primary flex items-center gap-2">
              <CalendarDays size={16} className="text-green-400" /> Upcoming Bookings
            </h2>
            <a href="/admin/bookings" className="text-xs text-green-300 hover:text-green-200 min-h-0">View all →</a>
          </div>
          {upcomingBookings.length === 0 ? (
            <EmptyState icon={CalendarDays} title="No upcoming bookings" />
          ) : (
            <div className="space-y-3">
              {upcomingBookings.map(b => (
                <div key={b.id} className="flex items-center justify-between gap-3 pb-2.5 border-b border-white/[0.05] last:border-0 last:pb-0">
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-text-primary truncate">{b.customer?.name}</div>
                    <div className="text-xs text-text-muted mt-0.5">
                      {b.table?.name} ·{" "}
                      {new Date(b.slotStart).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}
                    </div>
                  </div>
                  <StatusBadge status="RESERVED" size="xs" />
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* 7. Quick Access */}
      <section aria-label="Quick navigation">
        <h2 className="font-display text-lg font-bold text-text-primary mb-4">Quick Access</h2>
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
          {[
            { href: "/admin/tables",        label: "Tables",        icon: Layers,       desc: "Status & maintenance" },
            { href: "/admin/customers",     label: "Customers",     icon: Users,        desc: "Profiles & tiers" },
            { href: "/admin/bookings",      label: "Bookings",      icon: CalendarDays, desc: "Slots & check-in" },
            { href: "/admin/credit-ledger", label: "Credit Ledger", icon: CreditCard,   desc: "Dues & limits" },
            { href: "/admin/activity",      label: "Activity Log",  icon: Activity,     desc: "Staff audit trail" },
            { href: "/admin/settings",      label: "Settings",      icon: Settings,     desc: "Rates & staff" },
          ].map(link => {
            const Icon = link.icon;
            return (
              <a
                key={link.href}
                href={link.href}
                className="glass glass-hover p-4 group block min-w-0"
              >
                <div className="w-9 h-9 rounded-xl bg-green-900/50 border border-green-700/40 flex items-center justify-center mb-3 group-hover:bg-green-800/60 transition">
                  <Icon size={18} className="text-green-300" />
                </div>
                <div className="font-semibold text-text-primary text-sm truncate">{link.label}</div>
                <div className="text-xs text-text-muted mt-0.5 truncate">{link.desc}</div>
              </a>
            );
          })}
        </div>
      </section>
    </AdminShell>
  );
}
