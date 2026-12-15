"use client";

import { useEffect, useState } from "react";
import { ArrowLeft, Calendar, Play, XCircle } from "lucide-react";
import PageContainer from "@/components/ui/PageContainer";
import StatusBadge from "@/components/ui/StatusBadge";
import EmptyState from "@/components/ui/EmptyState";
import { SkeletonTable } from "@/components/ui/Skeleton";
import { useToast } from "@/components/ui/Toast";

type Booking = {
  id: string; slotStart: string; slotEnd: string; status: string; billingMode: string; gameType: string;
  advancePaise: number;
  refundPaise: number | null;
  table: { number: number; name: string };
  customer: { name: string };
};

const STATUS_BADGE: Record<string, string> = {
  CONFIRMED: "RESERVED", RUNNING: "RUNNING", COMPLETED: "FREE",
  CANCELLED: "MAINTENANCE", NO_SHOW: "TIME_OVER",
};

export default function BookingsView() {
  const { toast } = useToast();
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/bookings")
      .then(r => r.json())
      .then(d => {
        setBookings(Array.isArray(d) ? d : []);
        setLoading(false);
      });
  }, []);

  async function runBooking(id: string) {
    const res = await fetch(`/api/bookings/${id}/run`, { method: "POST" });
    if (res.ok) {
      setBookings(prev => prev.map(b => b.id === id ? { ...b, status: "RUNNING" } : b));
      toast("Booking checked in and table started");
    } else {
      toast("Failed to start booking", "error");
    }
  }

  async function cancelBooking(id: string) {
    const res = await fetch(`/api/bookings/${id}/cancel`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reason: "Staff cancellation" }),
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok) {
      setBookings(prev => prev.map(b => b.id === id ? { ...b, status: "CANCELLED", refundPaise: data.refundPaise ?? 0 } : b));
      toast(
        data.refundPaise > 0
          ? `Booking cancelled — refund ₹${(data.refundPaise / 100).toFixed(2)}`
          : "Booking cancelled — no refund",
        "info"
      );
    } else {
      toast("Failed to cancel booking", "error");
    }
  }

  return (
    <div className="min-h-screen flex flex-col">
      <header className="sticky top-0 z-20 glass-dark">
        <div className="max-w-[1360px] mx-auto w-full px-4 md:px-6 py-3 flex items-center gap-3">
          <a href="/reception" className="btn-secondary px-3 py-2 rounded-xl text-xs font-medium inline-flex items-center gap-1.5 min-h-[38px]">
            <ArrowLeft size={14} /> Reception
          </a>
          <h1 className="font-display text-lg font-bold text-text-primary">Bookings</h1>
        </div>
      </header>

      <main className="flex-1">
        <PageContainer className="space-y-4">
          {loading ? (
            <SkeletonTable rows={6} />
          ) : bookings.length === 0 ? (
            <div className="glass p-6">
              <EmptyState icon={Calendar} title="No bookings" description="Booked slots will appear here." />
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {bookings.map(b => (
                <div key={b.id} className="glass glass-hover p-5 flex items-center justify-between gap-4">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap mb-1">
                      <span className="font-display font-bold text-text-primary">{b.table.name}</span>
                      <StatusBadge status={STATUS_BADGE[b.status] ?? "FREE"} size="xs" />
                    </div>
                    <div className="text-xs text-text-secondary tabular-nums">
                      {new Date(b.slotStart).toLocaleString("en-IN", { dateStyle: "short", timeStyle: "short" })} →{" "}
                      {new Date(b.slotEnd).toLocaleTimeString("en-IN", { timeStyle: "short" })}
                    </div>
                    <div className="text-xs text-text-muted mt-1 truncate">
                      {b.customer?.name} · {b.billingMode.replace("_", " ").toLowerCase()} · {b.gameType.toLowerCase()}
                    </div>
                  </div>
                  <div className="flex gap-2 flex-shrink-0">
                    {b.status === "CONFIRMED" && (
                      <>
                        <button
                          type="button"
                          onClick={() => runBooking(b.id)}
                          className="btn-primary text-xs font-semibold px-3 py-2 rounded-xl inline-flex items-center gap-1 min-h-[38px]"
                        >
                          <Play size={13} /> Check-in
                        </button>
                        <button
                          type="button"
                          onClick={() => cancelBooking(b.id)}
                          className="bg-danger-bg border border-danger-border text-danger-text text-xs font-semibold px-3 py-2 rounded-xl inline-flex items-center gap-1 min-h-[38px]"
                        >
                          <XCircle size={13} /> Cancel
                        </button>
                      </>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </PageContainer>
      </main>
    </div>
  );
}
