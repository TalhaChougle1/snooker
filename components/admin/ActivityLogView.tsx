"use client";

import { useEffect, useState, useCallback } from "react";
import { Download, Search, ChevronLeft, ChevronRight, Activity, RotateCcw } from "lucide-react";
import AdminShell from "@/components/admin/AdminShell";
import { SkeletonTable } from "@/components/ui/Skeleton";
import EmptyState from "@/components/ui/EmptyState";
import { useToast } from "@/components/ui/Toast";

type Log = {
  id: string;
  actorId: string;
  action: string;
  ipAddress: string | null;
  ipLabel: string;
  detail: string;
  createdAt: string;
  actor: { id: string; name: string; role: string };
};

type StaffOption = { id: string; name: string; role: string };

const ACTION_LABELS: Record<string, string> = {
  LOGIN:                "Signed in",
  LOGIN_FAILED:         "Failed sign-in",
  LOGOUT:               "Signed out",
  LOGOUT_IDLE:          "Session timed out",
  STAFF_SWITCH:         "Switched staff",
  SESSION_START:        "Session started",
  SESSION_PAUSE:        "Session paused",
  SESSION_RESUME:       "Session resumed",
  SESSION_END:          "Session ended",
  SESSION_EXTEND:       "Session extended",
  SESSION_VOID:         "Session voided",
  PAYMENT_TAKEN:        "Payment taken",
  CREDIT_ISSUED:        "Credit given",
  CREDIT_REPAYMENT:     "Repayment recorded",
  WRONG_CREDIT_PASSWORD:"Wrong credit password",
  CREDIT_LOCKED:        "Credit actions locked",
  BOOKING_CREATED:      "Booking created",
  BOOKING_CANCELLED:    "Booking cancelled",
  REFUND_PROCESSED:     "Refund processed",
  RATE_CHANGED:         "Rates updated",
  ALERT_ACKNOWLEDGED:   "Alert dismissed",
  MEMBERSHIP_ASSIGNED:  "Membership assigned",
  STAFF_CREATED:        "Staff added",
  STAFF_PASSWORD_RESET: "Password reset",
  TABLE_STATUS_CHANGED: "Table status changed",
};

const ACTION_COLORS: Record<string, string> = {
  LOGIN: "text-green-300",
  LOGIN_FAILED: "text-danger-text",
  SESSION_START: "text-green-300",
  SESSION_END: "text-text-secondary",
  PAYMENT_TAKEN: "text-gold-300",
  CREDIT_ISSUED: "text-warning-text",
  CREDIT_REPAYMENT: "text-green-300",
  WRONG_CREDIT_PASSWORD: "text-danger-text",
  CREDIT_LOCKED: "text-danger-text",
  RATE_CHANGED: "text-info-text",
  SESSION_VOID: "text-danger-text",
};

function relativeTime(dateStr: string): string {
  const diff = Date.now() - new Date(dateStr).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  return `${days}d ago`;
}

function humanizeEnum(value: string): string {
  return value
    .toLowerCase()
    .split("_")
    .map(word => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

function Avatar({ name }: { name: string }) {
  const initials = name.split(" ").map(w => w[0]).slice(0, 2).join("").toUpperCase();
  return (
    <div className="w-7 h-7 rounded-full bg-green-900/60 border border-green-700/50 flex items-center justify-center text-xs font-bold text-green-300 flex-shrink-0">
      {initials}
    </div>
  );
}

export default function ActivityLogView({ adminName = "Admin" }: { adminName?: string }) {
  const { toast } = useToast();
  const [logs, setLogs] = useState<Log[]>([]);
  const [staffList, setStaffList] = useState<StaffOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState("");
  const [staffId, setStaffId] = useState("");
  const [action, setAction] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const PAGE_SIZE = 25;

  const fetchLogs = useCallback((p = 1) => {
    setLoading(true);
    const params = new URLSearchParams({
      page: String(p),
      pageSize: String(PAGE_SIZE),
      ...(q ? { q } : {}),
      ...(staffId ? { staffId } : {}),
      ...(action ? { action } : {}),
      ...(from ? { from } : {}),
      ...(to ? { to } : {}),
    });
    fetch(`/api/admin/activity?${params}`)
      .then(r => r.json())
      .then(d => {
        setLogs(d.logs ?? []);
        setTotal(d.total ?? 0);
        if (Array.isArray(d.staffList)) setStaffList(d.staffList);
        setLoading(false);
      });
  }, [q, staffId, action, from, to]);

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => {
      void fetchLogs(page);
    });
    return () => window.cancelAnimationFrame(frame);
  }, [page, fetchLogs]);

  function resetFilters() {
    setQ("");
    setStaffId("");
    setAction("");
    setFrom("");
    setTo("");
    setPage(1);
  }

  function handleExport() {
    const rows = [
      ["Time", "Staff", "Action", "Detail", "Source"],
      ...logs.map(l => [
        new Date(l.createdAt).toLocaleString("en-IN"),
        l.actor?.name ?? "",
        ACTION_LABELS[l.action] ?? l.action,
        l.detail,
        l.ipLabel,
      ]),
    ];
    const csv = rows.map(r => r.map(c => `"${String(c).replace(/"/g, '""')}"`).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "activity-log.csv";
    a.click();
    URL.revokeObjectURL(url);
    toast("Activity log exported to CSV", "info");
  }

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <AdminShell
      adminName={adminName}
      title="Activity Log"
      subtitle={`${total.toLocaleString()} recorded audit events`}
      onRefresh={() => fetchLogs(page)}
      headerActions={
        <button
          type="button"
          onClick={handleExport}
          className="btn-secondary flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold min-h-[40px]"
        >
          <Download size={14} /> Export CSV
        </button>
      }
    >
      {/* Mobile / inline header */}
      <div className="flex md:hidden items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-xl font-bold text-text-primary">Activity Log</h2>
          <p className="text-xs text-text-muted">{total.toLocaleString()} events</p>
        </div>
        <button type="button" onClick={handleExport} className="btn-secondary px-3 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5">
          <Download size={14} /> CSV
        </button>
      </div>

      {/* Filter Bar */}
      <section aria-label="Activity filters" className="glass p-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
          <div className="relative lg:col-span-2">
            <Search size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-text-muted pointer-events-none" />
            <input
              aria-label="Search activity"
              placeholder="Search detail, staff, source…"
              value={q}
              onChange={e => { setQ(e.target.value); setPage(1); }}
              className="w-full felt-input pl-9 pr-4 py-2.5 text-sm"
            />
          </div>

          <select
            aria-label="Filter by staff"
            value={staffId}
            onChange={e => { setStaffId(e.target.value); setPage(1); }}
            className="felt-input px-3 py-2.5 text-sm"
          >
            <option value="">All staff</option>
            {staffList.map(s => (
              <option key={s.id} value={s.id} className="bg-[#061C14]">{s.name}</option>
            ))}
          </select>

          <select
            aria-label="Filter by action type"
            value={action}
            onChange={e => { setAction(e.target.value); setPage(1); }}
            className="felt-input px-3 py-2.5 text-sm"
          >
            <option value="">All actions</option>
            {Object.entries(ACTION_LABELS).map(([k, label]) => (
              <option key={k} value={k} className="bg-[#061C14]">{label}</option>
            ))}
          </select>

          <input
            type="date"
            aria-label="From date"
            value={from}
            onChange={e => { setFrom(e.target.value); setPage(1); }}
            className="felt-input px-3 py-2.5 text-sm"
          />

          <div className="flex gap-2">
            <input
              type="date"
              aria-label="To date"
              value={to}
              onChange={e => { setTo(e.target.value); setPage(1); }}
              className="felt-input px-3 py-2.5 text-sm flex-1 min-w-0"
            />
            {(q || staffId || action || from || to) && (
              <button
                type="button"
                onClick={resetFilters}
                title="Clear filters"
                aria-label="Clear filters"
                className="btn-secondary px-3 rounded-xl flex items-center justify-center min-w-[44px]"
              >
                <RotateCcw size={14} />
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Table */}
      {loading ? (
        <SkeletonTable rows={8} />
      ) : logs.length === 0 ? (
        <div className="glass p-6">
          <EmptyState
            icon={Activity}
            title="No matching activity"
            description="Try adjusting your filters or date range."
            action={
              <button type="button" onClick={resetFilters} className="btn-primary px-4 py-2 rounded-xl text-xs font-semibold">
                Reset filters
              </button>
            }
          />
        </div>
      ) : (
        <div className="glass overflow-hidden">
          <div className="overflow-x-auto max-h-[65vh] overflow-y-auto">
            <table className="w-full text-sm table-zebra" role="table">
              <thead className="sticky top-0 z-10 glass-dark">
                <tr>
                  <th scope="col" className="text-left px-4 py-3.5 text-xs font-semibold text-text-secondary uppercase tracking-wider">Staff</th>
                  <th scope="col" className="text-left px-4 py-3.5 text-xs font-semibold text-text-secondary uppercase tracking-wider">Action</th>
                  <th scope="col" className="text-left px-4 py-3.5 text-xs font-semibold text-text-secondary uppercase tracking-wider">Detail</th>
                  <th scope="col" className="text-left px-4 py-3.5 text-xs font-semibold text-text-secondary uppercase tracking-wider">Time</th>
                  <th scope="col" className="text-left px-4 py-3.5 text-xs font-semibold text-text-secondary uppercase tracking-wider hidden md:table-cell">Source</th>
                </tr>
              </thead>
              <tbody>
                {logs.map(l => {
                  const dt = new Date(l.createdAt);
                  const exactStr = dt.toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "medium", timeZone: "Asia/Kolkata" });
                  const fullDateLine = dt.toLocaleString("en-IN", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Kolkata" });
                  return (
                    <tr key={l.id} className="border-t border-white/[0.06] hover:bg-white/[0.04] transition-colors">
                      <td className="px-4 py-3 whitespace-nowrap">
                        <div className="flex items-center gap-2.5">
                          <Avatar name={l.actor?.name ?? "?"} />
                          <span className="text-text-primary text-xs font-medium">{l.actor?.name ?? "System"}</span>
                        </div>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <span className={`text-xs font-semibold ${ACTION_COLORS[l.action] ?? "text-text-secondary"}`}>
                          {ACTION_LABELS[l.action] ?? humanizeEnum(l.action)}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-xs text-text-secondary max-w-sm">
                        {l.detail}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap" title={exactStr}>
                        <div className="text-xs font-medium text-text-primary tabular-nums">{relativeTime(l.createdAt)}</div>
                        <div className="text-[11px] text-text-muted tabular-nums">{fullDateLine}</div>
                      </td>
                      <td className="px-4 py-3 text-xs text-text-muted hidden md:table-cell whitespace-nowrap">
                        {l.ipLabel}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          <div className="flex items-center justify-between px-4 py-3.5 border-t border-white/[0.08] bg-black/20">
            <span className="text-xs text-text-muted tabular-nums">
              Page {page} of {totalPages} · {total.toLocaleString()} entries
            </span>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage(p => Math.max(1, p - 1))}
                className="btn-secondary flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-medium disabled:opacity-40 min-h-[36px]"
              >
                <ChevronLeft size={14} /> Prev
              </button>
              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                className="btn-secondary flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-medium disabled:opacity-40 min-h-[36px]"
              >
                Next <ChevronRight size={14} />
              </button>
            </div>
          </div>
        </div>
      )}
    </AdminShell>
  );
}
