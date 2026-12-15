"use client";

import { useState } from "react";
import { ArrowLeft, CalendarCheck } from "lucide-react";
import PageContainer from "@/components/ui/PageContainer";
import { useToast } from "@/components/ui/Toast";

type TableOpt = { id: string; number: number; name: string };

export default function CustomerBookClient({ userId, tables }: { userId: string; tables: TableOpt[] }) {
  const { toast } = useToast();
  const [tableId, setTableId] = useState(tables[0]?.id ?? "");
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [time, setTime] = useState("18:00");
  const [durationMins, setDurationMins] = useState(60);
  const [billingMode, setBillingMode] = useState<"PER_HOUR" | "PER_FRAME">("PER_HOUR");
  const [gameType, setGameType] = useState<"SINGLES" | "DOUBLES">("SINGLES");
  const [submitting, setSubmitting] = useState(false);

  async function handleBook(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    const slotStart = new Date(`${date}T${time}:00+05:30`);
    const slotEnd = new Date(slotStart.getTime() + durationMins * 60_000);
    const res = await fetch("/api/bookings", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        tableId,
        customerId: userId,
        slotStart: slotStart.toISOString(),
        slotEnd: slotEnd.toISOString(),
        billingMode,
        gameType,
      }),
    });
    const d = await res.json().catch(() => ({}));
    setSubmitting(false);
    if (res.ok) {
      toast("Table slot booked!");
      window.location.href = "/portal";
    } else {
      toast(d.error ?? "Slot unavailable or outside booking window", "error");
    }
  }

  return (
    <div className="min-h-screen flex flex-col">
      <header className="glass-dark sticky top-0 z-20">
        <div className="max-w-[1360px] mx-auto w-full px-4 md:px-6 py-3 flex items-center gap-3">
          <a href="/portal" className="btn-secondary px-3 py-2 rounded-xl text-xs font-medium inline-flex items-center gap-1.5 min-h-[38px]">
            <ArrowLeft size={14} /> Portal
          </a>
          <h1 className="font-display text-lg font-bold text-text-primary">Book a Table</h1>
        </div>
      </header>

      <main className="flex-1">
        <PageContainer>
          <div className="max-w-xl mx-auto">
            <form onSubmit={handleBook} className="glass p-6 space-y-5">
            <div>
              <h2 className="font-display text-xl font-bold text-text-primary">Reserve Your Slot</h2>
              <p className="text-xs text-text-muted mt-0.5">Select a table, time, and match format</p>
            </div>

            <div className="rounded-xl border border-gold-400/25 bg-gold-400/[0.06] px-4 py-3 text-xs text-text-secondary">
              Cancellation policy: 50% advance refund if cancelled at least 1 hour before the slot.
              No refund for cancellations made less than 1 hour before the slot.
            </div>

            <div className="space-y-4">
              <label className="block text-xs font-medium text-text-secondary">
                Table
                <select value={tableId} onChange={e => setTableId(e.target.value)} className="mt-1.5 w-full felt-input px-3.5 py-2.5 text-sm">
                  {tables.map(t => (
                    <option key={t.id} value={t.id} className="bg-[#061C14]">{t.name}</option>
                  ))}
                </select>
              </label>

              <div className="grid grid-cols-2 gap-3">
                <label className="block text-xs font-medium text-text-secondary">
                  Date
                  <input type="date" value={date} onChange={e => setDate(e.target.value)} required className="mt-1.5 w-full felt-input px-3.5 py-2.5 text-sm" />
                </label>
                <label className="block text-xs font-medium text-text-secondary">
                  Start Time (IST)
                  <input type="time" value={time} onChange={e => setTime(e.target.value)} required className="mt-1.5 w-full felt-input px-3.5 py-2.5 text-sm" />
                </label>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <label className="block text-xs font-medium text-text-secondary">
                  Duration
                  <select value={durationMins} onChange={e => setDurationMins(parseInt(e.target.value, 10))} className="mt-1.5 w-full felt-input px-3.5 py-2.5 text-sm">
                    <option value={35} className="bg-[#061C14]">35 min (1 Frame)</option>
                    <option value={60} className="bg-[#061C14]">60 min (1 Hour)</option>
                    <option value={90} className="bg-[#061C14]">90 min</option>
                    <option value={120} className="bg-[#061C14]">120 min (2 Hours)</option>
                  </select>
                </label>
                <label className="block text-xs font-medium text-text-secondary">
                  Format
                  <select value={gameType} onChange={e => setGameType(e.target.value as "SINGLES" | "DOUBLES")} className="mt-1.5 w-full felt-input px-3.5 py-2.5 text-sm">
                    <option value="SINGLES" className="bg-[#061C14]">Singles</option>
                    <option value="DOUBLES" className="bg-[#061C14]">Doubles</option>
                  </select>
                </label>
              </div>

              <div className="grid grid-cols-2 gap-2">
                {(["PER_HOUR", "PER_FRAME"] as const).map(m => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setBillingMode(m)}
                    className={`py-2.5 rounded-xl text-xs font-semibold border transition ${
                      billingMode === m ? "btn-primary border-transparent" : "btn-secondary"
                    }`}
                  >
                    {m === "PER_HOUR" ? "Per Hour" : "Per Frame"}
                  </button>
                ))}
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="btn-gold w-full py-3.5 rounded-xl text-sm flex items-center justify-center gap-2 disabled:opacity-50"
            >
              <CalendarCheck size={16} />
              {submitting ? "Booking…" : "Confirm Reservation"}
            </button>
            </form>
          </div>
        </PageContainer>
      </main>
    </div>
  );
}
