"use client";

import { useEffect, useState, useCallback } from "react";
import { Users, Search, Crown, ShieldOff, ShieldCheck } from "lucide-react";
import AdminShell from "@/components/admin/AdminShell";
import EmptyState from "@/components/ui/EmptyState";
import { SkeletonTable } from "@/components/ui/Skeleton";
import { useToast } from "@/components/ui/Toast";

type CustomerRow = {
  id: string; name: string; email: string; phone: string | null;
  creditBalancePaise: number; hasDues: boolean; noDiscount: boolean;
  membership: { tier: string; endDate: string; loyaltyPoints: number } | null;
};

function formatINR(p: number) {
  return `₹${(p / 100).toLocaleString("en-IN", { maximumFractionDigits: 0 })}`;
}

export default function AdminCustomersView({ adminName }: { adminName: string }) {
  const { toast } = useToast();
  const [customers, setCustomers] = useState<CustomerRow[]>([]);
  const [q, setQ] = useState("");
  const [tierFilter, setTierFilter] = useState("");
  const [tagFilter, setTagFilter] = useState("");
  const [duesOnly, setDuesOnly] = useState(false);
  const [loading, setLoading] = useState(true);

  const load = useCallback(() => {
    setLoading(true);
    const params = new URLSearchParams();
    if (q) params.set("q", q);
    if (tierFilter) params.set("tier", tierFilter);
    if (tagFilter) params.set("tag", tagFilter);
    if (duesOnly) params.set("dues", "1");
    const query = params.size ? `?${params.toString()}` : "";
    fetch(`/api/customers${query}`)
      .then(r => r.json())
      .then(d => {
        setCustomers(Array.isArray(d) ? d : []);
        setLoading(false);
      });
  }, [q, tierFilter, tagFilter, duesOnly]);

  useEffect(() => { load(); }, [load]);

  async function toggleNoDiscount(c: CustomerRow) {
    const res = await fetch(`/api/admin/customers/${c.id}/no-discount`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ noDiscount: !c.noDiscount }),
    });
    if (res.ok) {
      toast(`${c.name} ${!c.noDiscount ? "marked no-discount" : "discount restored"}`);
      load();
    } else {
      toast("Failed to update customer flag", "error");
    }
  }

  const filtered = tierFilter
    ? customers.filter(c => (c.membership?.tier ?? "NONE") === tierFilter)
    : customers;

  return (
    <AdminShell
      adminName={adminName}
      title="Customers"
      subtitle={`${customers.length} registered players`}
      onRefresh={load}
    >
      <div className="md:hidden">
        <h2 className="font-display text-xl font-bold text-text-primary">Customers</h2>
      </div>

      <div className="glass p-4 flex flex-col sm:flex-row sm:flex-wrap gap-3">
        <div className="relative flex-1">
          <Search size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-text-muted pointer-events-none" />
          <input
            placeholder="Search by name, email, or phone…"
            value={q}
            onChange={e => setQ(e.target.value)}
            className="w-full felt-input pl-9 pr-4 py-2.5 text-sm"
          />
        </div>
        <select
          aria-label="Filter by membership tier"
          value={tierFilter}
          onChange={e => setTierFilter(e.target.value)}
          className="felt-input px-3.5 py-2.5 text-sm"
        >
          <option value="">All tiers</option>
          <option value="NONE" className="bg-[#061C14]">Non-member</option>
          <option value="STARTER" className="bg-[#061C14]">Starter</option>
          <option value="BASIC" className="bg-[#061C14]">Basic</option>
          <option value="PREMIUM" className="bg-[#061C14]">Premium</option>
        </select>
        <input
          aria-label="Filter by tag"
          placeholder="Tag"
          value={tagFilter}
          onChange={(e) => setTagFilter(e.target.value)}
          className="felt-input px-3.5 py-2.5 text-sm sm:w-32"
        />
        <label className="inline-flex items-center gap-2 px-3 py-2 text-sm text-text-secondary">
          <input type="checkbox" checked={duesOnly} onChange={(e) => setDuesOnly(e.target.checked)} /> Dues only
        </label>
        <a href="/api/customers/export" className="btn-secondary px-3.5 py-2.5 rounded-xl text-sm text-center">Export CSV</a>
      </div>

      {loading ? (
        <SkeletonTable rows={8} />
      ) : filtered.length === 0 ? (
        <div className="glass p-6">
          <EmptyState icon={Users} title="No customers found" description="Try another search query or tier filter." />
        </div>
      ) : (
        <div className="glass overflow-hidden">
          <div className="overflow-x-auto max-h-[65vh] overflow-y-auto">
            <table className="w-full text-sm table-zebra">
              <thead className="sticky top-0 z-10 glass-dark">
                <tr>
                  <th scope="col" className="text-left px-4 py-3.5 pl-5 text-xs font-semibold text-text-secondary uppercase tracking-wider">Customer</th>
                  <th scope="col" className="text-left px-4 py-3.5 text-xs font-semibold text-text-secondary uppercase tracking-wider">Tier</th>
                  <th scope="col" className="text-left px-4 py-3.5 text-xs font-semibold text-text-secondary uppercase tracking-wider">Outstanding Dues</th>
                  <th scope="col" className="text-left px-4 py-3.5 text-xs font-semibold text-text-secondary uppercase tracking-wider">Loyalty</th>
                  <th scope="col" className="text-left px-4 py-3.5 text-xs font-semibold text-text-secondary uppercase tracking-wider">Discount Override</th>
                  <th scope="col" className="text-right px-4 py-3.5 pr-5 text-xs font-semibold text-text-secondary uppercase tracking-wider">Action</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map(c => {
                  const tier = c.membership?.tier ?? "NONE";
                  return (
                    <tr key={c.id} className="border-t border-white/[0.06] hover:bg-white/[0.04] transition-colors">
                      <td className="px-4 py-3 pl-5">
                        <div className="font-semibold text-text-primary text-xs">{c.name}</div>
                        <div className="text-[11px] text-text-muted">{c.email} · {c.phone ?? "—"}</div>
                      </td>
                      <td className="px-4 py-3">
                        <span className={`inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-0.5 rounded-full border tier-${tier}`}>
                          {tier === "PREMIUM" && <Crown size={10} />}
                          {tier === "NONE" ? "Non-member" : tier}
                        </span>
                      </td>
                      <td className="px-4 py-3 tabular-nums text-xs">
                        {c.creditBalancePaise > 0 ? (
                          <span className="text-danger-text font-semibold">{formatINR(c.creditBalancePaise)}</span>
                        ) : (
                          <span className="text-text-muted">₹0</span>
                        )}
                      </td>
                      <td className="px-4 py-3 tabular-nums text-xs text-text-secondary">
                        {c.membership?.loyaltyPoints ?? 0} pts
                      </td>
                      <td className="px-4 py-3">
                        <button
                          type="button"
                          onClick={() => toggleNoDiscount(c)}
                          className={`inline-flex items-center gap-1 text-xs px-2.5 py-1 rounded-lg border min-h-[32px] transition ${
                            c.noDiscount
                              ? "bg-danger-bg border-danger-border text-danger-text"
                              : "bg-green-900/35 border-green-700/40 text-green-300"
                          }`}
                        >
                          {c.noDiscount ? <><ShieldOff size={12} /> Blocked</> : <><ShieldCheck size={12} /> Eligible</>}
                        </button>
                      </td>
                      <td className="px-4 py-3 pr-5 text-right">
                        <a href={`/reception/customers/${c.id}`} className="text-xs text-green-300 hover:text-green-200 font-medium">
                          Profile →
                        </a>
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
