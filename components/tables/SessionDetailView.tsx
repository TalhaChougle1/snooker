"use client";

import { useEffect, useState, useCallback } from "react";
import { ArrowLeft, CreditCard, Clock, CheckCircle2, Plus } from "lucide-react";
import { formatTimerDisplay } from "@/lib/timer";
import StatusBadge from "@/components/ui/StatusBadge";
import PageContainer from "@/components/ui/PageContainer";
import { useToast } from "@/components/ui/Toast";
import { buildInvoiceHtml, printInvoice, whatsappShareText } from "@/lib/integrations/print";

type LineItem = { id: string; description: string; amountPaise: number; isDiscount: boolean };
type BillPreview = { lineItems: LineItem[]; subtotalPaise: number; discountPaise: number; totalPaise: number };
type SessionData = {
  id: string; tableId: string; billingMode: string; gameType: string; startedAt: string;
  endedAt: string | null; pausedAt: string | null; timeOverAt: string | null;
  frameCount: number; bookedMinutes: number | null; noDiscount: boolean; isVoided: boolean;
  table: { number: number; name: string };
  players: { id: string; displayName: string; phone: string | null; leaveAt: string | null }[];
  customer: { id: string; name: string; phone: string } | null;
  timerState: { elapsedMs: number; remainingMs: number; bookedMs: number; status: string; overrunMs: number; frameCount: number; frameDurationMs: number; currentFrame: number } | null;
  bill: { id: string; billNumber: string; minimumBillApplied: boolean; cgstPaise: number; sgstPaise: number; subtotalPaise: number; totalPaise: number; finalizedAt: string | null; lineItems: LineItem[]; payments: { amountPaise: number; method: string; verifiedAt: string }[] } | null;
};

function formatINR(paise: number) { return `₹${(Math.abs(paise) / 100).toFixed(2)}`; }

export default function SessionDetailView({ sessionId }: { sessionId: string }) {
  const { toast } = useToast();
  const [session, setSession] = useState<SessionData | null>(null);
  const [preview, setPreview] = useState<BillPreview | null>(null);
  const [liveTimer, setLiveTimer] = useState<SessionData["timerState"]>(null);
  const [paymentMethod, setPaymentMethod] = useState("CASH");
  const [payLoading, setPayLoading] = useState(false);
  const [endLoading, setEndLoading] = useState(false);
  const [extendLoading, setExtendLoading] = useState(false);
  const [payAmount, setPayAmount] = useState("");
  const [creditPassword, setCreditPassword] = useState("");
  const [newPlayerName, setNewPlayerName] = useState("");
  const [splitMode, setSplitMode] = useState<"EVEN"|"PERCENTAGE"|"LOSER_PAYS"|"CUSTOM">("EVEN");

  async function addPlayer() {
    if (!newPlayerName.trim()) return;
    const res = await fetch(`/api/sessions/${sessionId}/players`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ displayName: newPlayerName.trim() }),
    });
    if (res.ok) { setNewPlayerName(""); await loadSession(); } else toast("Could not add player", "error");
  }

  async function removePlayer(playerId: string) {
    const res = await fetch(`/api/sessions/${sessionId}/players?playerId=${encodeURIComponent(playerId)}`, { method: "DELETE" });
    if (res.ok) await loadSession(); else toast("Could not remove player", "error");
  }

  async function saveSplit() {
    const players = session?.players?.filter(p => !p.leaveAt) ?? [];
    if (players.length < 2) { toast("Add at least two active players", "error"); return; }
    const splits = players.map(p => ({ playerLabel: p.displayName, customerId: undefined, ratioPct: 50, amountPaise: 0 }));
    if (splitMode === "PERCENTAGE" && players.length === 2) {
      splits[0].ratioPct = 70;
      splits[1].ratioPct = 30;
    }
    const res = await fetch(`/api/billing/${sessionId}/split`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ mode: splitMode, splits }),
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok) toast("Player split saved"); else toast(data.error ?? "Invalid split", "error");
  }

  const loadSession = useCallback(async () => {
    const res = await fetch(`/api/sessions/${sessionId}`);
    if (res.ok) {
      const data = await res.json();
      setSession(data);
      setLiveTimer(data.timerState);
    }
  }, [sessionId]);

  const loadPreview = useCallback(async () => {
    const res = await fetch(`/api/billing/${sessionId}/preview`);
    if (res.ok) setPreview(await res.json());
  }, [sessionId]);

  useEffect(() => {
    loadSession();
    loadPreview();

    const es = new EventSource("/api/events");
    es.onmessage = (event) => {
      const msg = JSON.parse(event.data);
      if (msg.type === "TIMER_TICK" && msg.payload.sessionId === sessionId) {
        setLiveTimer(prev => ({
          ...msg.payload,
          bookedMs: msg.payload.bookedMs ?? prev?.bookedMs ?? 0,
        }));
      }
      if (msg.type === "TABLE_UPDATE") {
        loadSession();
        loadPreview();
      }
    };
    return () => es.close();
  }, [sessionId, loadSession, loadPreview]);

  async function handleEnd() {
    setEndLoading(true);
    const res = await fetch(`/api/sessions/${sessionId}/end`, { method: "PATCH" });
    const data = await res.json().catch(() => ({}));
    if (res.ok) {
      toast("Session ended");
      await loadSession();
      await loadPreview();
    } else {
      toast(data.error ?? "Failed to end session", "error");
    }
    setEndLoading(false);
  }

  async function handleExtend(minutes: number) {
    setExtendLoading(true);
    const res = await fetch(`/api/sessions/${sessionId}/extend`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ addedMinutes: minutes, paymentMethod: "CASH" }),
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok) {
      toast(`Extended session by +${minutes} min`);
      await loadSession();
      await loadPreview();
    } else {
      toast(data.error ?? "Failed to extend session", "error");
    }
    setExtendLoading(false);
  }

  async function handlePay() {
    setPayLoading(true);
    if (!session?.bill) {
      await fetch(`/api/sessions/${sessionId}/end`, { method: "PATCH" });
    }
    await loadSession();
    const res = await fetch(`/api/billing/${sessionId}/pay`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        method: paymentMethod,
        amountPaise: payAmount ? Math.round(Number(payAmount) * 100) : undefined,
        creditPassword: paymentMethod === "CREDIT" ? creditPassword : undefined,
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok) {
      toast(`Payment of ${formatINR(data.totalPaise)} recorded`);
      await loadSession();
    } else {
      toast(data.error ?? "Payment failed", "error");
    }
    setPayLoading(false);
  }

  if (!session) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-text-muted">Loading session…</div>
      </div>
    );
  }

  const timer = liveTimer ?? session.timerState;
  const display = timer ? formatTimerDisplay(timer as Parameters<typeof formatTimerDisplay>[0]) : null;
  const isActive = !session.endedAt && !session.isVoided;
  const isPaid = session.bill?.finalizedAt != null;

  return (
    <div className="min-h-screen flex flex-col">
      <header className="sticky top-0 z-20 glass-dark">
        <div className="max-w-[1360px] mx-auto w-full px-4 md:px-6 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <a href="/reception" className="btn-secondary px-3 py-2 rounded-xl text-xs font-medium inline-flex items-center gap-1.5 min-h-[38px]">
              <ArrowLeft size={14} /> Reception
            </a>
            <h1 className="font-display text-lg font-bold text-text-primary">{session.table.name}</h1>
            <StatusBadge status={session.isVoided ? "MAINTENANCE" : timer?.status ?? "FREE"} size="xs" />
          </div>
        </div>
      </header>

      <main className="flex-1">
        <PageContainer>
          <div className="max-w-3xl mx-auto space-y-5">
          {isActive && display && (
            <div className={`glass p-6 text-center ${
              timer?.status === "TIME_OVER" ? "animate-pulse-danger border-danger-border"
              : timer?.status === "WARNING" ? "animate-pulse-warning border-warning-border"
              : ""
            }`}>
              <div className={`text-5xl font-extrabold tabular-nums ${display.color}`}>
                {display.prefix}{display.value}
              </div>
              <div className="text-xs text-text-muted uppercase tracking-wider mt-1.5">{display.label}</div>
              {session.billingMode === "PER_FRAME" && timer && (
                <div className="mt-2 text-sm font-semibold text-gold-300 tabular-nums">
                  Frame {timer.currentFrame || 1} of {timer.frameCount || session.frameCount}
                </div>
              )}
              {!isPaid && (
                <div className="mt-4 flex justify-center gap-2">
                  <button
                    type="button"
                    disabled={extendLoading}
                    onClick={() => handleExtend(5)}
                    className="btn-secondary px-4 py-2 rounded-xl text-xs inline-flex items-center gap-1.5 min-h-[38px]"
                  >
                    <Plus size={14} /> Extend +5 min
                  </button>
                  <button
                    type="button"
                    disabled={extendLoading}
                    onClick={() => handleExtend(15)}
                    className="btn-gold px-4 py-2 rounded-xl text-xs inline-flex items-center gap-1.5 min-h-[38px]"
                  >
                    <Plus size={14} /> Extend +15 min
                  </button>
                  <button
                    type="button"
                    disabled={extendLoading}
                    onClick={() => handleExtend(30)}
                    className="btn-secondary px-4 py-2 rounded-xl text-xs inline-flex items-center gap-1.5 min-h-[38px]"
                  >
                    <Clock size={14} /> +30 min
                  </button>
                </div>
              )}
            </div>
          )}

          <div className="glass p-5">
            <h2 className="font-display text-base font-bold text-text-primary mb-3">Session Details</h2>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-sm">
              <div><div className="text-xs text-text-muted">Mode</div><div className="text-text-primary font-medium">{session.billingMode.replace("_", " ")}</div></div>
              <div><div className="text-xs text-text-muted">Game</div><div className="text-text-primary font-medium">{session.gameType}</div></div>
              <div><div className="text-xs text-text-muted">Customer</div><div className="text-text-primary font-medium">{session.customer?.name ?? "Walk-in"}</div></div>
              <div><div className="text-xs text-text-muted">Started</div><div className="text-text-primary tabular-nums">{new Date(session.startedAt).toLocaleTimeString("en-IN")}</div></div>
            </div>
          </div>

          {isActive && (
            <div className="glass p-5">
              <h2 className="font-display text-base font-bold text-text-primary mb-3">Players</h2>
              <div className="space-y-2">
                {session.players?.filter(p => !p.leaveAt).map(player => (
                  <div key={player.id} className="flex items-center justify-between gap-3 rounded-xl border border-white/10 px-3 py-2">
                    <span className="text-sm font-semibold text-text-primary">{player.displayName}</span>
                    <button type="button" className="btn-secondary px-2 py-1 text-xs rounded-lg" onClick={() => removePlayer(player.id)}>Remove</button>
                  </div>
                ))}
                <div className="flex gap-2">
                  <input value={newPlayerName} onChange={e => setNewPlayerName(e.target.value)} placeholder="Player name" className="felt-input flex-1 px-3 py-2"/>
                  <button type="button" className="btn-primary px-4 py-2 rounded-xl text-sm" onClick={addPlayer}>Add</button>
                </div>
              </div>
            </div>
          )}

          {(preview || session.bill) && (
            <div className="glass p-5">
              <h2 className="font-display text-base font-bold text-text-primary mb-3">Itemised Bill</h2>
              <div className="divide-y divide-white/[0.06]">
                {(preview?.lineItems ?? session.bill?.lineItems ?? []).map((li, i) => (
                  <div key={i} className="flex justify-between text-sm py-2">
                    <span className={li.isDiscount ? "text-green-300" : "text-text-secondary"}>{li.description}</span>
                    <span className={`tabular-nums font-semibold ${li.isDiscount ? "text-green-300" : "text-text-primary"}`}>
                      {li.amountPaise < 0 ? "-" : ""}{formatINR(li.amountPaise)}
                    </span>
                  </div>
                ))}
              </div>
              <div className="flex justify-between font-bold text-text-primary mt-4 pt-3 border-t border-white/10 text-lg">
                <span>Total</span>
                <span className="tabular-nums text-gold-300">{formatINR(preview?.totalPaise ?? session.bill?.totalPaise ?? 0)}</span>
              </div>
            </div>
          )}

          {session.players?.filter(p => !p.leaveAt).length >= 2 && (
            <div className="glass p-5">
              <h2 className="font-display text-base font-bold text-text-primary mb-3">Bill split</h2>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {([["EVEN","50:50"],["PERCENTAGE","70:30"],["LOSER_PAYS","Loser pays"],["CUSTOM","Custom"]] as const).map(([value,label]) => (
                  <button key={value} type="button" className={`py-2 rounded-xl text-xs font-semibold ${splitMode === value ? "btn-primary" : "btn-secondary"}`} onClick={() => setSplitMode(value)}>{label}</button>
                ))}
              </div>
              <button type="button" className="btn-primary w-full mt-3 py-2.5 rounded-xl text-sm" onClick={saveSplit}>Save split</button>
            </div>
          )}

          {!isPaid && !session.isVoided && (
            <div className="glass p-5 space-y-4">
              <div>
                <label className="text-xs text-text-secondary uppercase tracking-wider block mb-2">Payment method</label>
                <div className="grid grid-cols-3 gap-2">
                  {["CASH", "UPI", "CARD", "CREDIT"].map(m => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setPaymentMethod(m)}
                      className={`py-2.5 rounded-xl text-sm font-semibold border transition ${
                        paymentMethod === m ? "btn-primary border-transparent" : "btn-secondary"
                      }`}
                    >
                      {m}
                    </button>
                  ))}
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-xs text-text-secondary block mb-1">Partial amount (₹)</label>
                  <input type="number" min="0.01" step="0.01" value={payAmount} onChange={e => setPayAmount(e.target.value)} className="felt-input w-full px-3 py-2" placeholder="Full balance"/>
                </div>
                {paymentMethod === "CREDIT" && (
                  <div>
                    <label className="text-xs text-text-secondary block mb-1">Credit password</label>
                    <input type="password" value={creditPassword} onChange={e => setCreditPassword(e.target.value)} className="felt-input w-full px-3 py-2" placeholder="Staff credit password"/>
                  </div>
                )}
              </div>
              <div className="flex gap-3">
                {!session.endedAt && (
                  <button
                    type="button"
                    onClick={handleEnd}
                    disabled={endLoading}
                    className="btn-secondary flex-1 py-3 rounded-xl font-semibold text-sm disabled:opacity-50"
                  >
                    {endLoading ? "Ending…" : "End Session"}
                  </button>
                )}
                <button
                  type="button"
                  onClick={handlePay}
                  disabled={payLoading}
                  className="btn-primary flex-1 py-3 rounded-xl font-bold text-sm inline-flex items-center justify-center gap-2 disabled:opacity-50"
                >
                  <CreditCard size={16} />
                  {payLoading ? "Processing…" : `Pay ${formatINR(preview?.totalPaise ?? session.bill?.totalPaise ?? 0)}`}
                </button>
              </div>
            </div>
          )}

          {isPaid && (
            <div className="glass p-6 text-center border-green-500/40">
              <CheckCircle2 size={28} className="text-green-400 mx-auto mb-2" />
              <div className="text-green-300 font-display font-bold text-lg">Paid & Finalised</div>
              <div className="text-text-secondary text-sm mt-1 tabular-nums">
                {formatINR(session.bill!.payments[0]?.amountPaise ?? 0)} via {session.bill!.payments[0]?.method}
              </div>
              <div className="mt-4 flex justify-center gap-2">
                {(["80MM","A4"] as const).map(format => (
                  <button key={format} type="button" className="btn-secondary px-3 py-2 rounded-xl text-xs" onClick={() => printInvoice(buildInvoiceHtml({
                    format, clubName:"The Ace Lounge", billNumber:session.bill!.billNumber, tableName:session.table.name,
                    date:new Date(), lines:(session.bill!.lineItems ?? []).map(l=>({description:l.description,amountPaise:l.amountPaise})),
                    subtotalPaise:session.bill!.subtotalPaise, cgstPaise:session.bill!.cgstPaise, sgstPaise:session.bill!.sgstPaise,
                    totalPaise:session.bill!.totalPaise, minimumBillApplied:session.bill!.minimumBillApplied,
                  }))}>{format === "80MM" ? "Print 80 mm" : "Print A4"}</button>
                ))}
                <a className="btn-secondary px-3 py-2 rounded-xl text-xs" target="_blank" rel="noreferrer" href={`https://wa.me/?text=${encodeURIComponent(whatsappShareText({clubName:"The Ace Lounge",billNumber:session.bill!.billNumber,tableName:session.table.name,totalPaise:session.bill!.totalPaise}))}`}>WhatsApp</a>
              </div>
            </div>
          )}
          </div>
        </PageContainer>
      </main>
    </div>
  );
}
