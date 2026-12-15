"use client";

import { useEffect, useState, useCallback } from "react";
import AceLogo from "@/components/ui/AceLogo";
import { Star, Clock, Gift, LogOut, CreditCard, Calendar, Crown, XCircle } from "lucide-react";
import PageContainer from "@/components/ui/PageContainer";
import StatusBadge from "@/components/ui/StatusBadge";
import EmptyState from "@/components/ui/EmptyState";
import { useToast } from "@/components/ui/Toast";
import { formatTimerDisplay } from "@/lib/timer";

type Membership = {
  tier: string;
  endDate: string;
  freePlayUsedMins: number;
  loyaltyPoints: number;
  guestPassesUsed: number;
};

type CustomerData = {
  id: string; name: string; email: string; phone: string | null;
  membership: Membership | null;
  creditBalancePaise: number;
  noDiscount: boolean;
  activeSessions?: Array<{
    id: string;
    tableName: string;
    billingMode: string;
    frameCount: number;
    startedAt: string;
    timerState: { elapsedMs: number; remainingMs: number; bookedMs: number; status: "RUNNING" | "WARNING" | "TIME_OVER" | "PAUSED"; overrunMs: number; frameCount: number; frameDurationMs: number; currentFrame: number };
  }>;
};

type MembershipConfig = {
  tier: string; freePlayMinutes: number; guestPasses: number; tableDiscountPct: number;
};

type StampData = {
  card: { stamps: number; rewards: number; redeemed: number };
  config: { unlockCount: number; rewardType: string; rewardValuePaise: number };
};

type BookingRow = {
  id: string; slotStart: string; slotEnd: string; status: string; billingMode: string; gameType: string;
  advancePaise: number;
  refundPaise: number | null;
  table: { name: string };
};

function formatINR(p: number) { return `₹${(p / 100).toLocaleString("en-IN")}`; }
function daysUntil(date: string) {
  return Math.max(0, Math.ceil((new Date(date).getTime() - Date.now()) / 86_400_000));
}

const TIER_STYLES: Record<string, { border: string; text: string; icon: string }> = {
  NONE:    { border: "border-[rgba(212,175,55,0.16)]", text: "text-text-secondary", icon: "" },
  STARTER: { border: "border-[#A0A0A0]/45", text: "text-[#E2E8F0]", icon: "⭐" },
  BASIC:   { border: "border-[#4A90D9]/50", text: "text-info-text", icon: "💎" },
  PREMIUM: { border: "border-gold-400/60", text: "text-gold-300", icon: "👑" },
};

export default function CustomerPortal({ userId, userName }: { userId: string; userName: string }) {
  const { toast } = useToast();
  const [customer, setCustomer] = useState<CustomerData | null>(null);
  const [configs, setConfigs] = useState<MembershipConfig[]>([]);
  const [bookings, setBookings] = useState<BookingRow[]>([]);
  const [stamp, setStamp] = useState<StampData | null>(null);

  const loadData = useCallback(() => {
    fetch(`/api/customers/${userId}`).then(r => r.json()).then(setCustomer);
    fetch("/api/memberships/config").then(r => r.ok ? r.json() : []).then(d => {
      if (Array.isArray(d)) setConfigs(d);
    });
    fetch("/api/bookings").then(r => r.ok ? r.json() : []).then(d => {
      if (Array.isArray(d)) setBookings(d);
    });
    fetch(`/api/stamps/${userId}`).then(r => r.ok ? r.json() : null).then(setStamp);
  }, [userId]);

  useEffect(() => {
    loadData();
    const es = new EventSource("/api/events");
    es.onmessage = (event) => {
      const msg = JSON.parse(event.data);
      if (msg.type === "TIMER_TICK" || msg.type === "TABLE_UPDATE") loadData();
    };
    return () => es.close();
  }, [loadData]);

  async function handleCancelBooking(id: string) {
    const res = await fetch(`/api/bookings/${id}/cancel`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reason: "Customer self-cancellation" }),
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok) {
      toast(
        data.refundPaise > 0
          ? `Booking cancelled — 50% refund of ${formatINR(data.refundPaise)}`
          : "Booking cancelled — no refund",
        "info"
      );
      loadData();
    } else {
      toast("Unable to cancel booking", "error");
    }
  }

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    window.location.href = "/login";
  }

  const tier = customer?.membership?.tier ?? "NONE";
  const style = TIER_STYLES[tier] ?? TIER_STYLES.NONE;
  const activeCfg = configs.find(c => c.tier === tier);
  const expiry = customer?.membership?.endDate;
  const freeUsed = customer?.membership?.freePlayUsedMins ?? 0;
  const freeTotal = activeCfg?.freePlayMinutes ?? (tier === "BASIC" ? 60 : tier === "PREMIUM" ? 180 : 0);
  const freeRemaining = Math.max(0, freeTotal - freeUsed);
  const freePct = freeTotal > 0 ? Math.min(100, Math.round((freeUsed / freeTotal) * 100)) : 0;
  const points = customer?.membership?.loyaltyPoints ?? 0;

  return (
    <div className="min-h-screen flex flex-col">
      {/* Header */}
      <header className="glass-dark sticky top-0 z-20">
        <div className="max-w-[1360px] mx-auto w-full px-4 md:px-6 py-3 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div
              className="w-8 h-8 rounded-lg flex items-center justify-center overflow-hidden"
              style={{ background: "rgba(11,59,44,0.9)", border: "1px solid rgba(212,175,55,0.2)" }}
            >
              <AceLogo variant="mark" width={28} />
            </div>
            <div>
              <span className="font-display text-lg font-bold text-text-primary">The Ace Lounge</span>
              <span className="text-[11px] uppercase tracking-widest text-gold-300/80 ml-2 hidden sm:inline">Member Portal</span>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <a href="/portal/book" className="btn-primary px-3.5 py-2 rounded-xl text-xs font-semibold min-h-[38px] inline-flex items-center gap-1.5">
              <Calendar size={14} /> Book a Table
            </a>
            <button
              type="button"
              onClick={handleLogout}
              className="btn-secondary flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium min-h-[38px]"
            >
              <LogOut size={14} /> Logout
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1">
        <PageContainer className="space-y-6">
          {/* Welcome */}
          <div className="glass p-4 sm:p-5">
            <p className="text-xs uppercase tracking-[0.2em] text-gold-300/80 mb-1">Player Account</p>
            <h1 className="font-display text-2xl md:text-3xl font-bold text-text-primary">
              Hello, <span className="text-green-300">{userName}</span>
            </h1>
            <p className="text-sm text-text-secondary mt-0.5">Membership perks, khata dues, and upcoming table bookings</p>
          </div>

          {customer?.activeSessions && customer.activeSessions.length > 0 && (
            <section aria-label="Active table sessions" className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {customer.activeSessions.map((session) => {
                const timerDisplay = formatTimerDisplay(session.timerState);
                return (
                  <div key={session.id} className="glass p-5">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="text-xs text-text-muted uppercase tracking-wider">Active session</div>
                        <h2 className="font-display text-xl font-bold text-text-primary mt-1">{session.tableName}</h2>
                      </div>
                      <StatusBadge status={session.timerState.status} size="xs" />
                    </div>
                    <div className={`mt-3 text-3xl font-bold tabular-nums ${timerDisplay.color}`}>
                      {timerDisplay.prefix}{timerDisplay.value}
                    </div>
                    <div className="text-xs text-text-muted mt-1">{timerDisplay.label}</div>
                    {session.billingMode === "PER_FRAME" && (
                      <div className="mt-3 text-sm font-semibold text-gold-300 tabular-nums">
                        Frame {session.timerState.currentFrame || 1} of {session.timerState.frameCount || session.frameCount}
                      </div>
                    )}
                  </div>
                );
              })}
            </section>
          )}

          {/* Outstanding balance — prominent warning */}
          {customer && customer.creditBalancePaise > 0 && (
            <div className="glass p-5 border-danger-border">
              <div className="flex items-center justify-between gap-4 flex-wrap">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-danger-bg border border-danger-border flex items-center justify-center">
                    <CreditCard size={18} className="text-danger-text" />
                  </div>
                  <div>
                    <div className="text-xs font-semibold uppercase tracking-wider text-danger-text">Outstanding Balance</div>
                    <div className="text-2xl font-bold text-white tabular-nums">{formatINR(customer.creditBalancePaise)}</div>
                  </div>
                </div>
                <p className="text-xs text-danger-text">Please settle this balance at reception on your next visit.</p>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Membership card */}
            <div className={`lg:col-span-7 glass p-6 border ${style.border} tier-${tier}`}>
              <div className="flex items-center justify-between mb-5">
                <div>
                  <div className="text-xs text-text-muted uppercase tracking-wider mb-1">Membership Tier</div>
                  <div className={`font-display flex items-center gap-2 text-2xl font-bold ${style.text}`}>
                    {style.icon && <span>{style.icon}</span>}
                    {tier === "NONE" ? "Non-member" : tier.charAt(0) + tier.slice(1).toLowerCase()}
                  </div>
                </div>
                {expiry && (
                  <div className="text-right">
                    <div className="text-xs text-text-muted">Expires in</div>
                    <div className={`text-xl font-bold tabular-nums ${daysUntil(expiry) <= 7 ? "text-warning-text" : style.text}`}>
                      {daysUntil(expiry)}d
                    </div>
                  </div>
                )}
              </div>

              {tier !== "NONE" ? (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="bg-black/30 rounded-xl p-3.5 border border-white/[0.06]">
                    <div className="flex items-center gap-1.5 text-xs text-text-muted mb-1"><Clock size={12} /> Free Play Left</div>
                    {freeTotal > 0 ? (
                      <>
                        <div className={`text-sm font-bold ${style.text} tabular-nums`}>{freeRemaining}/{freeTotal} min</div>
                        <div className="mt-2 h-1.5 bg-black/40 rounded-full overflow-hidden">
                          <div className="h-full rounded-full bg-green-400" style={{ width: `${100 - freePct}%` }} />
                        </div>
                      </>
                    ) : <div className="text-xs text-text-muted">None in Starter</div>}
                  </div>

                  <div className="bg-black/30 rounded-xl p-3.5 border border-white/[0.06]">
                    <div className="flex items-center gap-1.5 text-xs text-text-muted mb-1"><Gift size={12} /> Guest Passes</div>
                    <div className={`text-sm font-bold ${style.text} tabular-nums`}>
                      {customer?.membership?.guestPassesUsed ?? 0} / {activeCfg?.guestPasses ?? (tier === "PREMIUM" ? 3 : tier === "BASIC" ? 1 : 0)}
                    </div>
                    <div className="text-[11px] text-text-muted mt-0.5">used this month</div>
                  </div>

                  <div className="bg-black/30 rounded-xl p-3.5 border border-white/[0.06]">
                    <div className="flex items-center gap-1.5 text-xs text-text-muted mb-1"><Star size={12} /> Loyalty Points</div>
                    <div className={`text-lg font-bold tabular-nums ${tier === "PREMIUM" ? "shimmer-gold" : style.text}`}>
                      {points.toLocaleString("en-IN")}
                    </div>
                  </div>
                </div>
              ) : (
                <div className="flex items-center gap-3 text-sm text-text-secondary bg-black/25 rounded-xl p-4">
                  <Crown size={18} className="text-gold-400 flex-shrink-0" />
                  <span>Ask at reception to upgrade to Starter, Basic, or Premium for table discounts and free play hours.</span>
                </div>
              )}
            </div>

            {/* Account Details */}
            {customer && (
              <div className="lg:col-span-5 glass p-6 flex flex-col justify-between">
                <div>
                  <h2 className="font-display text-base font-bold text-text-primary mb-4">Account Details</h2>
                  <div className="space-y-3 text-sm">
                    <div className="flex justify-between gap-2 pb-2 border-b border-white/[0.06]">
                      <span className="text-text-muted">Email</span>
                      <span className="text-text-primary truncate">{customer.email}</span>
                    </div>
                    <div className="flex justify-between gap-2 pb-2 border-b border-white/[0.06]">
                      <span className="text-text-muted">Phone</span>
                      <span className="text-text-primary tabular-nums">{customer.phone ?? "—"}</span>
                    </div>
                    <div className="flex justify-between gap-2">
                      <span className="text-text-muted">Table Discount</span>
                      <span className="text-green-300 font-semibold">{activeCfg?.tableDiscountPct ?? 0}%</span>
                    </div>
                  </div>
                </div>
                <a href="/portal/book" className="btn-gold w-full py-3 rounded-xl text-sm text-center mt-5 inline-flex items-center justify-center gap-2">
                  <Calendar size={15} /> Book Your Next Slot
                </a>
              </div>
            )}
          </div>

          {stamp && (
            <div className="glass p-5">
              <div className="flex items-center justify-between gap-4 flex-wrap">
                <div>
                  <div className="text-xs uppercase tracking-wider text-gold-300/80">Stamp Card</div>
                  <div className="text-2xl font-bold text-text-primary tabular-nums">
                    {stamp.card.stamps} / {stamp.config.unlockCount}
                  </div>
                  <div className="text-xs text-text-secondary mt-1">
                    {stamp.config.rewardType === "FREE_FRAME" ? "Reward: one free frame" : `Reward: ₹${(stamp.config.rewardValuePaise / 100).toLocaleString("en-IN")} flat`}
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-xs text-text-muted">Available rewards</div>
                  <div className="text-xl font-bold text-green-300 tabular-nums">{stamp.card.rewards}</div>
                  <div className="text-xs text-text-muted mt-1">{stamp.card.redeemed} redeemed</div>
                </div>
              </div>
            </div>
          )}

          {/* Bookings List */}
          <div className="glass p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-display text-lg font-bold text-text-primary">Your Bookings</h2>
              <a href="/portal/book" className="text-xs text-green-300 hover:text-green-200 min-h-0">+ New booking</a>
            </div>
            <div className="mb-4 rounded-xl border border-gold-400/25 bg-gold-400/[0.06] px-4 py-3 text-xs text-text-secondary">
              Cancellation policy: cancel at least 1 hour before the slot for a 50% advance refund.
              Cancellations made less than 1 hour before the slot receive no refund.
            </div>
            {bookings.length === 0 ? (
              <EmptyState
                icon={Calendar}
                title="No bookings yet"
                description="Reserve a snooker table slot online in seconds."
                action={<a href="/portal/book" className="btn-primary px-4 py-2 rounded-xl text-xs font-semibold">Book a Table</a>}
              />
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {bookings.map(b => (
                  <div key={b.id} className="rounded-xl bg-black/25 border border-white/[0.08] p-4 flex items-center justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2 mb-1">
                        <span className="font-semibold text-sm text-text-primary">{b.table?.name}</span>
                        <StatusBadge status={b.status === "CONFIRMED" ? "RESERVED" : b.status === "RUNNING" ? "RUNNING" : "FREE"} size="xs" />
                      </div>
                      <div className="text-xs text-text-secondary tabular-nums">
                        {new Date(b.slotStart).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}
                      </div>
                      <div className="text-[11px] text-text-muted mt-0.5">
                        {b.billingMode.replace("_", " ").toLowerCase()} · {b.gameType.toLowerCase()}
                      </div>
                    </div>
                    {b.status === "CONFIRMED" && (
                      <button
                        type="button"
                        onClick={() => handleCancelBooking(b.id)}
                        className="bg-danger-bg border border-danger-border text-danger-text px-3 py-1.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1 min-h-[36px]"
                      >
                        <XCircle size={13} /> Cancel
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </PageContainer>
      </main>
    </div>
  );
}
