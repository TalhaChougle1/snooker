"use client";

import { useEffect, useState, useCallback } from "react";
import { Crown, Users } from "lucide-react";
import AdminShell from "@/components/admin/AdminShell";
import EmptyState from "@/components/ui/EmptyState";
import { SkeletonCard } from "@/components/ui/Skeleton";
import { useToast } from "@/components/ui/Toast";

type TierConfig = {
  tier: string; monthlyFeePaise: number; tableDiscountPct: number;
  bookingWindowDays: number; freePlayMinutes: number; guestPasses: number; advancePct: number;
};

type Customer = {
  id: string; name: string; email: string;
  membership: { tier: string; endDate: string; loyaltyPoints: number } | null;
};

export default function AdminMembershipsView({ adminName }: { adminName: string }) {
  const { toast } = useToast();
  const [configs, setConfigs] = useState<TierConfig[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    const [cfg, cust] = await Promise.all([
      fetch("/api/memberships/config").then(r => r.ok ? r.json() : []),
      fetch("/api/customers").then(r => r.ok ? r.json() : []),
    ]);
    if (Array.isArray(cfg)) setConfigs(cfg);
    if (Array.isArray(cust)) setCustomers(cust);
    setLoading(false);
  }, []);

  useEffect(() => { load(); }, [load]);

  async function assignTier(customerId: string, tier: string) {
    const res = await fetch(`/api/memberships/${customerId}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ tier }),
    });
    if (res.ok) {
      toast(`Assigned ${tier} membership`);
      load();
    } else {
      toast("Failed to assign membership", "error");
    }
  }

  return (
    <AdminShell
      adminName={adminName}
      title="Memberships"
      subtitle="Tier benefits & member subscriptions"
      onRefresh={load}
    >
      <div className="md:hidden">
        <h2 className="font-display text-xl font-bold text-text-primary">Memberships</h2>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[0, 1, 2, 3].map(i => <SkeletonCard key={i} />)}
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {configs.map(c => {
              const count = customers.filter(u => (u.membership?.tier ?? "NONE") === c.tier).length;
              return (
                <div key={c.tier} className={`glass glass-hover p-5 border tier-${c.tier}`}>
                  <div className="flex items-center justify-between mb-3">
                    <span className="font-display text-lg font-bold">{c.tier}</span>
                    <Crown size={18} />
                  </div>
                  <div className="text-2xl font-bold tabular-nums text-text-primary">
                    ₹{(c.monthlyFeePaise / 100).toLocaleString("en-IN")}<span className="text-xs font-normal text-text-muted">/mo</span>
                  </div>
                  <div className="mt-3 space-y-1 text-xs text-text-secondary">
                    <div>{c.tableDiscountPct}% table discount</div>
                    <div>{c.bookingWindowDays}-day booking window</div>
                    <div>{c.freePlayMinutes} min free play / mo</div>
                    <div>{c.guestPasses} guest passes · {c.advancePct}% advance</div>
                  </div>
                  <div className="mt-4 pt-3 border-t border-white/[0.08] text-xs font-semibold text-text-primary">
                    {count} member{count === 1 ? "" : "s"}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="glass overflow-hidden">
            <div className="px-5 py-4 border-b border-white/[0.08] flex items-center justify-between">
              <h3 className="font-display text-base font-bold text-text-primary">Assign / Renew Member Tier</h3>
              <a href="/admin/settings" className="text-xs text-green-300 hover:text-green-200 min-h-0">Edit tier perks →</a>
            </div>
            {customers.length === 0 ? (
              <EmptyState icon={Users} title="No customers" />
            ) : (
              <div className="overflow-x-auto max-h-[55vh] overflow-y-auto">
                <table className="w-full text-sm table-zebra">
                  <thead className="sticky top-0 z-10 glass-dark">
                    <tr>
                      <th scope="col" className="text-left px-4 py-3 pl-5 text-xs font-semibold text-text-secondary uppercase">Customer</th>
                      <th scope="col" className="text-left px-4 py-3 text-xs font-semibold text-text-secondary uppercase">Current Tier</th>
                      <th scope="col" className="text-left px-4 py-3 text-xs font-semibold text-text-secondary uppercase">Points</th>
                      <th scope="col" className="text-right px-4 py-3 pr-5 text-xs font-semibold text-text-secondary uppercase">Assign Tier</th>
                    </tr>
                  </thead>
                  <tbody>
                    {customers.map(u => {
                      const tier = u.membership?.tier ?? "NONE";
                      return (
                        <tr key={u.id} className="border-t border-white/[0.06] hover:bg-white/[0.04]">
                          <td className="px-4 py-3 pl-5">
                            <div className="font-medium text-text-primary text-xs">{u.name}</div>
                            <div className="text-[11px] text-text-muted">{u.email}</div>
                          </td>
                          <td className="px-4 py-3">
                            <span className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full border tier-${tier}`}>{tier}</span>
                          </td>
                          <td className="px-4 py-3 text-xs tabular-nums text-text-secondary">{u.membership?.loyaltyPoints ?? 0}</td>
                          <td className="px-4 py-3 pr-5 text-right">
                            <select
                              aria-label={`Change tier for ${u.name}`}
                              value={tier}
                              onChange={e => assignTier(u.id, e.target.value)}
                              className="felt-input px-3 py-1.5 text-xs"
                            >
                              {["NONE", "STARTER", "BASIC", "PREMIUM"].map(t => (
                                <option key={t} value={t} className="bg-[#061C14]">{t}</option>
                              ))}
                            </select>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}
    </AdminShell>
  );
}
