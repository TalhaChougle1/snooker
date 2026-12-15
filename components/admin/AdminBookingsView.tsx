"use client";

import { useEffect, useState, useCallback } from "react";
import { CalendarDays, Play, XCircle } from "lucide-react";
import AdminShell from "@/components/admin/AdminShell";
import StatusBadge from "@/components/ui/StatusBadge";
import EmptyState from "@/components/ui/EmptyState";
import { SkeletonTable } from "@/components/ui/Skeleton";
import { useToast } from "@/components/ui/Toast";

type Booking = {
  id: string; slotStart: string; slotEnd: string; status: string; billingMode: string; gameType: string;
  advancePaise: number;
  refundPaise: number | null;
  table: { number: number; name: string };
  customer: { name: string; phone: string | null };
};

const BOOKING_STATUS_TO_BADGE: Record<string, string> = {
  CONFIRMED: "RESERVED",
  RUNNING:   "RUNNING",
  COMPLETED: "FREE",
  CANCELLED: "MAINTENANCE",
  NO_SHOW:   "TIME_OVER",
};

export default function AdminBookingsView({ adminName }: { adminName: string }) {
  const { toast } = useToast();
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [statusFilter, setStatusFilter] = useState("");
  const [loading, setLoading] = useState(true);

  const load = useCallback(() => {
    setLoading(true);
    const params = statusFilter ? `?status=${statusFilter}` : "";
    fetch(`/api/bookings${params}`)
      .then(r => r.json())
      .then(d => {
        setBookings(Array.isArray(d) ? d : []);
        setLoading(false);
      });
  }, [statusFilter]);

  useEffect(() => { load(); }, [load]);

  async function runBooking(id: string) {
    const res = await fetch(`/api/bookings/${id}/run`, { method: "POST" });
    if (res.ok) {
      toast("Booking checked in and table started");
      load();
    } else {
      const d = await res.json().catch(() => ({}));
      toast(d.error ?? "Failed to start booking", "error");
    }
  }

  async function cancelBooking(id: string) {
    const res = await fetch(`/api/bookings/${id}/cancel`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reason: "Admin cancellation" }),
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok) {
      toast(
        data.refundPaise > 0
          ? `Booking cancelled — refund ₹${(data.refundPaise / 100).toFixed(2)}`
          : "Booking cancelled — no refund",
        "info"
      );
      load();
    } else {
      toast("Failed to cancel booking", "error");
    }
  }

  return (
    <AdminShell
      adminName={adminName}
      title="Bookings"
      subtitle={`${bookings.length} reservations`}
      onRefresh={load}
    >
      <div className="md:hidden">
        <h2 className="font-display text-xl font-bold text-text-primary">Bookings</h2>
      </div>

      <div className="glass p-3 flex gap-2 flex-wrap">
        {["", "CONFIRMED", "RUNNING", "COMPLETED", "CANCELLED", "NO_SHOW"].map(s => (
          <button
            key={s || "ALL"}
            type="button"
            onClick={() => setStatusFilter(s)}
            className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition min-h-[38px] ${
              statusFilter === s ? "btn-primary" : "btn-secondary"
            }`}
          >
            {s === "" ? "All" : s.replace("_", " ")}
          </button>
        ))}
      </div>

      {loading ? (
        <SkeletonTable rows={6} />
      ) : bookings.length === 0 ? (
        <div className="glass p-6">
          <EmptyState icon={CalendarDays} title="No bookings match" description="Try selecting another status filter." />
        </div>
      ) : (
        <div className="glass overflow-hidden">
          <div className="overflow-x-auto max-h-[65vh] overflow-y-auto">
            <table className="w-full text-sm table-zebra">
              <thead className="sticky top-0 z-10 glass-dark">
                <tr>
                  <th scope="col" className="text-left px-4 py-3.5 pl-5 text-xs font-semibold text-text-secondary uppercase tracking-wider">Table</th>
                  <th scope="col" className="text-left px-4 py-3.5 text-xs font-semibold text-text-secondary uppercase tracking-wider">Customer</th>
                  <th scope="col" className="text-left px-4 py-3.5 text-xs font-semibold text-text-secondary uppercase tracking-wider">Slot Time</th>
                  <th scope="col" className="text-left px-4 py-3.5 text-xs font-semibold text-text-secondary uppercase tracking-wider">Format</th>
                  <th scope="col" className="text-left px-4 py-3.5 text-xs font-semibold text-text-secondary uppercase tracking-wider">Status</th>
                  <th scope="col" className="text-right px-4 py-3.5 pr-5 text-xs font-semibold text-text-secondary uppercase tracking-wider">Actions</th>
                </tr>
              </thead>
              <tbody>
                {bookings.map(b => (
                  <tr key={b.id} className="border-t border-white/[0.06] hover:bg-white/[0.04] transition-colors">
                    <td className="px-4 py-3 pl-5 font-semibold text-xs text-text-primary whitespace-nowrap">{b.table?.name}</td>
                    <td className="px-4 py-3 text-xs">
                      <div className="font-medium text-text-primary">{b.customer?.name}</div>
                      <div className="text-[11px] text-text-muted">{b.customer?.phone ?? "—"}</div>
                    </td>
                    <td className="px-4 py-3 text-xs text-text-secondary tabular-nums whitespace-nowrap">
                      {new Date(b.slotStart).toLocaleString("en-IN", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" })}
                      {" – "}
                      {new Date(b.slotEnd).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })}
                    </td>
                    <td className="px-4 py-3 text-xs text-text-muted whitespace-nowrap">
                      {b.billingMode.replace("_", " ").toLowerCase()} · {b.gameType.toLowerCase()}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={BOOKING_STATUS_TO_BADGE[b.status] ?? "FREE"} size="xs" />
                    </td>
                    <td className="px-4 py-3 pr-5 text-right whitespace-nowrap">
                      {b.status === "CONFIRMED" ? (
                        <div className="inline-flex gap-2">
                          <button
                            type="button"
                            onClick={() => runBooking(b.id)}
                            className="btn-primary px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1 min-h-[34px]"
                          >
                            <Play size={12} /> Check-in
                          </button>
                          <button
                            type="button"
                            onClick={() => cancelBooking(b.id)}
                            className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-danger-bg border border-danger-border text-danger-text inline-flex items-center gap-1 min-h-[34px]"
                          >
                            <XCircle size={12} /> Cancel
                          </button>
                        </div>
                      ) : (
                        <span className="text-xs text-text-muted">{b.status.replace("_", " ").toLowerCase()}</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </AdminShell>
  );
}
