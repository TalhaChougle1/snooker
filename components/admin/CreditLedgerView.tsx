"use client";

import { useEffect, useState, useCallback } from "react";
import { Download, CreditCard, AlertTriangle, RotateCcw } from "lucide-react";
import AdminShell from "@/components/admin/AdminShell";
import { SkeletonTable } from "@/components/ui/Skeleton";
import EmptyState from "@/components/ui/EmptyState";
import { useToast } from "@/components/ui/Toast";

type Entry = {
  id: string;
  customerId: string;
  amountPaise: number;
  reason: string;
  phone: string;
  runningBalancePaise: number;
  createdAt: string;
  customer: { id: string; name: string; phone: string };
  staff: { id: string; name: string };
};

type Option = { id: string; name: string };

function formatINR(paise: number) {
  return `₹${(Math.abs(paise) / 100).toLocaleString("en-IN", { maximumFractionDigits: 0 })}`;
}

function relativeTime(dateStr: string) {
  const diff = Date.now() - new Date(dateStr).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}

export default function CreditLedgerView({ adminName = "Admin" }: { adminName?: string }) {
  const { toast } = useToast();
  const [entries, setEntries] = useState<Entry[]>([]);
  const [balances, setBalances] = useState<Record<string, number>>({});
  const [limitPaise, setLimitPaise] = useState(200_000);
  const [customers, setCustomers] = useState<Option[]>([]);
  const [staffList, setStaffList] = useState<Option[]>([]);
  const [loading, setLoading] = useState(true);

  const [customerId, setCustomerId] = useState("");
  const [staffId, setStaffId] = useState("");
  const [type, setType] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");

  const fetchLedger = useCallback(() => {
    setLoading(true);
    const params = new URLSearchParams({
      ...(customerId ? { customerId } : {}),
      ...(staffId ? { staffId } : {}),
      ...(type ? { type } : {}),
      ...(from ? { from } : {}),
      ...(to ? { to } : {}),
    });
    fetch(`/api/admin/credit-ledger?${params}`)
      .then(r => r.json())
      .then(d => {
        setEntries(d.entries ?? []);
        setBalances(d.balances ?? {});
        if (d.limitPaise) setLimitPaise(d.limitPaise);
        if (Array.isArray(d.customers)) setCustomers(d.customers);
        if (Array.isArray(d.staffList)) setStaffList(d.staffList);
        setLoading(false);
      });
  }, [customerId, staffId, type, from, to]);

  useEffect(() => {
    fetchLedger();
  }, [fetchLedger]);

  function resetFilters() {
    setCustomerId("");
    setStaffId("");
    setType("");
    setFrom("");
    setTo("");
  }

  function handleExport() {
    const rows = [
      ["Date", "Customer", "Type", "Amount", "Reason", "Staff", "Running Balance", "Remaining Limit"],
      ...entries.map(e => {
        const bal = balances[e.customerId] ?? 0;
        const rem = Math.max(0, limitPaise - bal);
        return [
          new Date(e.createdAt).toLocaleString("en-IN"),
          e.customer?.name ?? "",
          e.amountPaise > 0 ? "Credit" : "Repayment",
          (Math.abs(e.amountPaise) / 100).toFixed(2),
          e.reason,
          e.staff?.name ?? "",
          (e.runningBalancePaise / 100).toFixed(2),
          (rem / 100).toFixed(2),
        ];
      }),
    ];
    const csv = rows.map(r => r.map(c => `"${String(c).replace(/"/g, '""')}"`).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "credit-ledger.csv";
    a.click();
    URL.revokeObjectURL(url);
    toast("Credit ledger exported to CSV", "info");
  }

  const totalOutstanding = Object.values(balances).reduce((s, v) => s + (v > 0 ? v : 0), 0);
  const nearLimitCount = Object.values(balances).filter(v => v >= limitPaise * 0.9).length;

  return (
    <AdminShell
      adminName={adminName}
      title="Credit Ledger"
      subtitle={`Customer khata & limit tracking · Limit ${formatINR(limitPaise)}`}
      onRefresh={fetchLedger}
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
      {/* Mobile header */}
      <div className="flex md:hidden items-center justify-between gap-3">
        <h2 className="font-display text-xl font-bold text-text-primary">Credit Ledger</h2>
        <button type="button" onClick={handleExport} className="btn-secondary px-3 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5">
          <Download size={14} /> CSV
        </button>
      </div>

      {/* Summary Banner */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="glass p-5 flex items-center gap-4">
          <div className="w-11 h-11 rounded-xl bg-warning-bg border border-warning-border flex items-center justify-center flex-shrink-0">
            <CreditCard size={18} className="text-warning-text" />
          </div>
          <div>
            <div className="text-xs text-text-secondary uppercase tracking-wider">Total Outstanding</div>
            <div className="text-2xl font-bold text-warning-text tabular-nums">{formatINR(totalOutstanding)}</div>
          </div>
        </div>

        <div className="glass p-5 flex items-center gap-4">
          <div className="w-11 h-11 rounded-xl bg-green-900/50 border border-green-700/50 flex items-center justify-center flex-shrink-0">
            <CreditCard size={18} className="text-green-300" />
          </div>
          <div>
            <div className="text-xs text-text-secondary uppercase tracking-wider">Ledger Entries</div>
            <div className="text-2xl font-bold text-text-primary tabular-nums">{entries.length}</div>
          </div>
        </div>

        <div className="glass p-5 flex items-center gap-4">
          <div className="w-11 h-11 rounded-xl bg-danger-bg border border-danger-border flex items-center justify-center flex-shrink-0">
            <AlertTriangle size={18} className="text-danger-text" />
          </div>
          <div>
            <div className="text-xs text-text-secondary uppercase tracking-wider">Near Limit (≥90%)</div>
            <div className="text-2xl font-bold text-gold-300 tabular-nums">{nearLimitCount}</div>
          </div>
        </div>
      </div>

      {/* Filters */}
      <section aria-label="Ledger filters" className="glass p-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <select
            aria-label="Filter by customer"
            value={customerId}
            onChange={e => setCustomerId(e.target.value)}
            className="felt-input px-3 py-2.5 text-sm"
          >
            <option value="">All customers</option>
            {customers.map(c => (
              <option key={c.id} value={c.id} className="bg-[#061C14]">{c.name}</option>
            ))}
          </select>

          <select
            aria-label="Filter by staff"
            value={staffId}
            onChange={e => setStaffId(e.target.value)}
            className="felt-input px-3 py-2.5 text-sm"
          >
            <option value="">All staff</option>
            {staffList.map(s => (
              <option key={s.id} value={s.id} className="bg-[#061C14]">{s.name}</option>
            ))}
          </select>

          <select
            aria-label="Filter by entry type"
            value={type}
            onChange={e => setType(e.target.value)}
            className="felt-input px-3 py-2.5 text-sm"
          >
            <option value="">All types</option>
            <option value="credit" className="bg-[#061C14]">Credit issued</option>
            <option value="repayment" className="bg-[#061C14]">Repayment</option>
          </select>

          <input
            type="date"
            aria-label="From date"
            value={from}
            onChange={e => setFrom(e.target.value)}
            className="felt-input px-3 py-2.5 text-sm"
          />

          <div className="flex gap-2">
            <input
              type="date"
              aria-label="To date"
              value={to}
              onChange={e => setTo(e.target.value)}
              className="felt-input px-3 py-2.5 text-sm flex-1 min-w-0"
            />
            {(customerId || staffId || type || from || to) && (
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

      {/* Ledger Table */}
      {loading ? (
        <SkeletonTable rows={6} />
      ) : entries.length === 0 ? (
        <div className="glass p-6">
          <EmptyState
            icon={CreditCard}
            title="No credit entries found"
            description="Credit entries and repayments will appear here."
            action={
              (customerId || staffId || type || from || to) ? (
                <button type="button" onClick={resetFilters} className="btn-primary px-4 py-2 rounded-xl text-xs font-semibold">
                  Reset filters
                </button>
              ) : undefined
            }
          />
        </div>
      ) : (
        <div className="glass overflow-hidden">
          <div className="overflow-x-auto max-h-[65vh] overflow-y-auto">
            <table className="w-full text-sm table-zebra" role="table">
              <thead className="sticky top-0 z-10 glass-dark">
                <tr>
                  <th scope="col" className="text-left px-4 py-3.5 pl-5 text-xs font-semibold text-text-secondary uppercase tracking-wider">Customer</th>
                  <th scope="col" className="text-left px-4 py-3.5 text-xs font-semibold text-text-secondary uppercase tracking-wider">Amount</th>
                  <th scope="col" className="text-left px-4 py-3.5 text-xs font-semibold text-text-secondary uppercase tracking-wider">Reason</th>
                  <th scope="col" className="text-left px-4 py-3.5 text-xs font-semibold text-text-secondary uppercase tracking-wider">Staff</th>
                  <th scope="col" className="text-left px-4 py-3.5 text-xs font-semibold text-text-secondary uppercase tracking-wider">Running Balance</th>
                  <th scope="col" className="text-left px-4 py-3.5 text-xs font-semibold text-text-secondary uppercase tracking-wider">Remaining Limit</th>
                  <th scope="col" className="text-left px-4 py-3.5 text-xs font-semibold text-text-secondary uppercase tracking-wider">Date & Time</th>
                </tr>
              </thead>
              <tbody>
                {entries.map(e => {
                  const customerBalance = Math.max(0, balances[e.customerId] ?? 0);
                  const remainingPaise = Math.max(0, limitPaise - customerBalance);
                  const usedPct = Math.min(100, Math.round((customerBalance / limitPaise) * 100));
                  const nearLimit = usedPct >= 90;
                  const dt = new Date(e.createdAt);
                  const exactStr = dt.toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "medium", timeZone: "Asia/Kolkata" });
                  const fullDateLine = dt.toLocaleString("en-IN", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Kolkata" });

                  return (
                    <tr key={e.id} className="border-t border-white/[0.06] hover:bg-white/[0.04] transition-colors">
                      <td className="px-4 py-3 pl-5 whitespace-nowrap">
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-text-primary text-xs">{e.customer?.name}</span>
                          {nearLimit && (
                            <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-danger-bg border border-[#D4AF37] text-gold-300">
                              Near limit
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-text-muted">{e.phone}</div>
                      </td>
                      <td className={`px-4 py-3 font-semibold text-xs tabular-nums whitespace-nowrap ${e.amountPaise > 0 ? "text-danger-text" : "text-green-300"}`}>
                        {e.amountPaise > 0 ? `−${formatINR(e.amountPaise)}` : `+${formatINR(e.amountPaise)}`}
                        <div className="text-[10px] text-text-muted font-normal">
                          {e.amountPaise > 0 ? "Credit" : "Repayment"}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-text-secondary text-xs max-w-[220px] truncate">{e.reason}</td>
                      <td className="px-4 py-3 text-text-secondary text-xs whitespace-nowrap">{e.staff?.name ?? "—"}</td>
                      <td className="px-4 py-3 text-text-primary font-semibold text-xs tabular-nums whitespace-nowrap">
                        {formatINR(e.runningBalancePaise)}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap min-w-[140px]">
                        <div className="flex items-center justify-between text-[11px] mb-1 tabular-nums">
                          <span className={nearLimit ? "text-gold-300 font-semibold" : "text-text-secondary"}>
                            {formatINR(remainingPaise)} left
                          </span>
                          <span className="text-text-muted">{usedPct}%</span>
                        </div>
                        <div className="h-1.5 w-full bg-black/40 rounded-full overflow-hidden">
                          <div
                            className="h-full rounded-full transition-all"
                            style={{
                              width: `${usedPct}%`,
                              background: nearLimit ? "#FCA5A5" : usedPct >= 70 ? "#FDE68A" : "#22C77E",
                            }}
                          />
                        </div>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap" title={exactStr}>
                        <div className="text-xs font-medium text-text-primary tabular-nums">{relativeTime(e.createdAt)}</div>
                        <div className="text-[11px] text-text-muted tabular-nums">{fullDateLine}</div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </AdminShell>
  );
}
