"use client";

import { useEffect, useState } from "react";
import { X, Play, Users, Clock, Plus, Trash2 } from "lucide-react";

type Props = {
  table: { id: string; name: string; type?: "STANDARD" | "VIP"; minimumBillPaise?: number };
  onClose: () => void;
  onStarted: () => void;
};
type Customer = { id: string; name: string; phone: string | null };
type Player = { customerId?: string; displayName: string; phone?: string };

export default function StartSessionModal({ table, onClose, onStarted }: Props) {
  const [step, setStep] = useState(0);
  const [billingMode, setBillingMode] = useState<"PER_FRAME" | "PER_MINUTE" | "PER_HOUR">("PER_FRAME");
  const [gameType, setGameType] = useState<"SINGLES" | "DOUBLES">("SINGLES");
  const [customerId, setCustomerId] = useState("");
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [bookedMinutes, setBookedMinutes] = useState(60);
  const [frameCount, setFrameCount] = useState(1);
  const [players, setPlayers] = useState<Player[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    fetch("/api/customers").then(r => r.ok ? r.json() : []).then(d => { if (Array.isArray(d)) setCustomers(d); }).catch(() => {});
  }, []);

  async function start() {
    setLoading(true);
    setError("");
    const selected = customers.find(c => c.id === customerId);
    const submittedPlayers = players.length
      ? players
      : selected
        ? [{ customerId: selected.id, displayName: selected.name, phone: selected.phone ?? undefined }]
        : [];
    try {
      const res = await fetch("/api/sessions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tableId: table.id, billingMode, gameType, customerId: customerId || undefined,
          bookedMinutes: billingMode === "PER_FRAME" ? undefined : bookedMinutes,
          frameCount: billingMode === "PER_FRAME" ? frameCount : 1,
          players: submittedPlayers,
        }),
      });
      const data = await res.json();
      if (!res.ok) setError(data.error ?? "Failed to start session");
      else onStarted();
    } catch {
      setError("Network error");
    } finally {
      setLoading(false);
    }
  }

  const titles = ["Table & game", "Billing", "Players", "Confirm"];
  return (
    <div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center z-50 p-4" role="dialog" aria-modal="true" aria-label={`Start session on ${table.name}`}>
      <div className="glass w-full max-w-md shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-white/10">
          <div><h2 className="font-display text-lg font-bold text-text-primary">New Session · {titles[step]}</h2><p className="text-xs text-text-muted">{table.name}{table.type === "VIP" ? " · VIP" : ""}</p></div>
          <button type="button" onClick={onClose} aria-label="Close" className="p-2 rounded-xl btn-secondary"><X size={16}/></button>
        </div>
        <div className="p-6 space-y-4">
          {error && <p role="alert" className="text-sm text-danger-text bg-danger-bg rounded-xl px-4 py-2">{error}</p>}
          {step === 0 && (
            <div className="grid grid-cols-2 gap-2">
              {(["SINGLES","DOUBLES"] as const).map(g => (
                <button key={g} type="button" onClick={() => setGameType(g)} className={`py-3 rounded-xl border font-semibold ${gameType === g ? "btn-primary" : "btn-secondary"}`}><Users size={15} className="inline mr-2"/>{g === "SINGLES" ? "Singles" : "Doubles"}</button>
              ))}
            </div>
          )}
          {step === 1 && (
            <>
              <div className="grid grid-cols-3 gap-2">
                {(["PER_FRAME","PER_MINUTE","PER_HOUR"] as const).map(m => (
                  <button key={m} type="button" onClick={() => setBillingMode(m)} className={`py-3 rounded-xl border text-sm font-semibold ${billingMode === m ? "btn-primary" : "btn-secondary"}`}>{m.replace("PER_","")}</button>
                ))}
              </div>
              {billingMode === "PER_FRAME" ? (
                <div className="flex items-center gap-3"><Clock size={16}/><button className="btn-secondary px-3" onClick={() => setFrameCount(v => Math.max(1,v-1))}>−</button><strong className="flex-1 text-center">{frameCount} frame(s)</strong><button className="btn-secondary px-3" onClick={() => setFrameCount(v => v+1)}>+</button></div>
              ) : (
                <div className="flex items-center gap-3"><Clock size={16}/><button className="btn-secondary px-3" onClick={() => setBookedMinutes(v => Math.max(15,v-15))}>−</button><strong className="flex-1 text-center">{bookedMinutes} min</strong><button className="btn-secondary px-3" onClick={() => setBookedMinutes(v => v+15)}>+</button></div>
              )}
              {table.type === "VIP" && table.minimumBillPaise ? <p className="text-sm text-gold-300">VIP minimum bill: ₹{(table.minimumBillPaise/100).toFixed(2)}</p> : null}
            </>
          )}
          {step === 2 && (
            <>
              <select value={customerId} onChange={e => setCustomerId(e.target.value)} className="w-full felt-input px-3 py-3">
                <option value="">Walk-in guest</option>
                {customers.map(c => <option key={c.id} value={c.id}>{c.name}{c.phone ? ` · ${c.phone}` : ""}</option>)}
              </select>
              {players.map((p,i) => (
                <div key={i} className="flex gap-2"><input className="felt-input flex-1 px-3 py-2" value={p.displayName} onChange={e => setPlayers(v => v.map((x,j) => j === i ? {...x, displayName:e.target.value} : x))} aria-label={`Player ${i+1} name`}/><button type="button" className="btn-secondary px-3" onClick={() => setPlayers(v => v.filter((_,j) => j !== i))} aria-label="Remove player"><Trash2 size={15}/></button></div>
              ))}
              <button type="button" className="btn-secondary w-full py-2 rounded-xl" onClick={() => setPlayers(v => [...v, {displayName:`Player ${v.length+1}`}])}><Plus size={15} className="inline mr-1"/>Add player</button>
            </>
          )}
          {step === 3 && (
            <div className="space-y-2 text-sm"><p><strong>{table.name}</strong> · {gameType}</p><p>{billingMode.replace("PER_","")} · {billingMode === "PER_FRAME" ? `${frameCount} frame(s)` : `${bookedMinutes} min`}</p><p>{customerId ? customers.find(c => c.id === customerId)?.name ?? "Member" : "Walk-in guest"}</p></div>
          )}
        </div>
        <div className="px-6 pb-6 flex gap-3">
          <button type="button" className="btn-secondary flex-1 py-3 rounded-xl" onClick={() => step === 0 ? onClose() : setStep(s => s-1)}>{step === 0 ? "Cancel" : "Back"}</button>
          {step < 3 ? (
            <button type="button" className="btn-primary flex-1 py-3 rounded-xl font-semibold" onClick={() => setStep(s => s+1)}>Next</button>
          ) : (
            <button type="button" onClick={start} disabled={loading} className="btn-primary flex-1 py-3 rounded-xl font-bold disabled:opacity-50"><Play size={15} className="inline mr-2"/>{loading ? "Starting…" : "Start Session"}</button>
          )}
        </div>
      </div>
    </div>
  );
}
