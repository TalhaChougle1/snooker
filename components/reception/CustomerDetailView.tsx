"use client";

import { useEffect, useState } from "react";
import { ArrowLeft, CreditCard } from "lucide-react";
import PageContainer from "@/components/ui/PageContainer";
import EmptyState from "@/components/ui/EmptyState";

type CustomerData = {
  id: string; name: string; email: string; phone: string | null; noDiscount: boolean;
  tags?: string[]; notes?: string | null; lastVisitAt?: string | null; totalVisits?: number; totalSpendPaise?: number;
  membership: { tier: string; endDate: string; freePlayUsedMins: number; loyaltyPoints: number } | null;
};
type CreditData = {
  outstandingPaise: number; limitPaise: number; remainingPaise: number;
  entries: { id: string; amountPaise: number; reason: string; createdAt: string; runningBalancePaise: number }[];
};

function formatINR(p: number) { return `₹${(Math.abs(p) / 100).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`; }

export default function CustomerDetailView({ customerId }: { customerId: string }) {
  const [customer, setCustomer] = useState<CustomerData | null>(null);
  const [credit, setCredit] = useState<CreditData | null>(null);
  const [stamp, setStamp] = useState<{ card: { stamps: number; rewards: number; redeemed: number }; config: { unlockCount: number; rewardType: string; rewardValuePaise: number } } | null>(null);

  useEffect(() => {
    fetch(`/api/customers/${customerId}`).then(r => r.json()).then(setCustomer);
    fetch(`/api/credit/customer/${customerId}`).then(r => r.json()).then(setCredit);
    fetch(`/api/stamps/${customerId}`).then(r => r.ok ? r.json() : null).then(setStamp);
  }, [customerId]);

  if (!customer) {
    return (
      <div className="min-h-screen flex items-center justify-center text-text-muted">Loading profile…</div>
    );
  }

  const pct = credit && credit.limitPaise > 0
    ? Math.min(100, Math.round((credit.outstandingPaise / credit.limitPaise) * 100))
    : 0;

  return (
    <div className="min-h-screen flex flex-col">
      <header className="sticky top-0 z-20 glass-dark">
        <div className="max-w-[1360px] mx-auto w-full px-4 md:px-6 py-3 flex items-center gap-3">
          <a href="/reception/customers" className="btn-secondary px-3 py-2 rounded-xl text-xs font-medium inline-flex items-center gap-1.5 min-h-[38px]">
            <ArrowLeft size={14} /> Customers
          </a>
          <h1 className="font-display text-lg font-bold text-text-primary">{customer.name}</h1>
        </div>
      </header>

      <main className="flex-1">
        <PageContainer>
          <div className="max-w-3xl mx-auto space-y-5">
          {credit && credit.outstandingPaise > 0 && (
            <div className="glass p-5 border-danger-border">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-danger-text font-semibold text-sm">Outstanding: {formatINR(credit.outstandingPaise)}</span>
                    {pct >= 90 && (
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-danger-bg border border-[#D4AF37] text-gold-300">
                        Near limit
                      </span>
                    )}
                  </div>
                  <div className="text-text-muted text-xs mt-1 tabular-nums">
                    Remaining limit: {formatINR(credit.remainingPaise)} of {formatINR(credit.limitPaise)}
                  </div>
                </div>
                <div className="w-full sm:w-40">
                  <div className="h-2 bg-black/40 rounded-full overflow-hidden">
                    <div
                      className="h-full rounded-full"
                      style={{ width: `${pct}%`, background: pct >= 90 ? "#FCA5A5" : pct >= 70 ? "#FDE68A" : "#22C77E" }}
                    />
                  </div>
                </div>
              </div>
            </div>
          )}

          <div className="glass p-5">
            <h2 className="font-display text-base font-bold text-text-primary mb-3">Player Details</h2>
            <div className="grid grid-cols-2 gap-4 text-sm">
              <div><div className="text-xs text-text-muted">Email</div><div className="text-text-primary">{customer.email}</div></div>
              <div><div className="text-xs text-text-muted">Phone</div><div className="text-text-primary">{customer.phone ?? "—"}</div></div>
              <div><div className="text-xs text-text-muted">Membership</div><div className="text-text-primary">{customer.membership?.tier ?? "None"}</div></div>
              <div><div className="text-xs text-text-muted">Discount</div><div className="text-text-primary">{customer.noDiscount ? "Blocked" : "Eligible"}</div></div>
              <div><div className="text-xs text-text-muted">Visits</div><div className="text-text-primary tabular-nums">{customer.totalVisits ?? 0}</div></div>
              <div><div className="text-xs text-text-muted">Spend</div><div className="text-text-primary tabular-nums">{formatINR(customer.totalSpendPaise ?? 0)}</div></div>
              <div className="col-span-2"><div className="text-xs text-text-muted">Tags</div><div className="text-text-primary">{customer.tags?.join(", ") || "—"}</div></div>
              <div className="col-span-2"><div className="text-xs text-text-muted">Notes</div><div className="text-text-primary whitespace-pre-wrap">{customer.notes || "—"}</div></div>
            </div>
          </div>

          {stamp && (
            <div className="glass p-5 flex items-center justify-between gap-4">
              <div>
                <h2 className="font-display text-base font-bold text-text-primary">Stamp Card</h2>
                <div className="text-sm text-text-secondary tabular-nums mt-1">{stamp.card.stamps} / {stamp.config.unlockCount} stamps · {stamp.card.rewards} reward(s) available</div>
              </div>
              <button
                type="button"
                disabled={stamp.card.rewards < 1}
                onClick={async () => {
                  await fetch(`/api/stamps/${customerId}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" });
                  window.location.reload();
                }}
                className="btn-gold px-4 py-2 rounded-xl text-xs disabled:opacity-50"
              >
                Redeem Reward
              </button>
            </div>
          )}

          <div className="glass p-5">
            <h2 className="font-display text-base font-bold text-text-primary mb-3">Credit History</h2>
            {!credit || credit.entries.length === 0 ? (
              <EmptyState icon={CreditCard} title="No credit history" description="Customer has no credit or repayment entries." />
            ) : (
              <div className="divide-y divide-white/[0.06]">
                {credit.entries.map(e => (
                  <div key={e.id} className="flex justify-between items-center py-2.5 text-sm">
                    <div>
                      <span className={`font-semibold tabular-nums ${e.amountPaise < 0 ? "text-green-300" : "text-danger-text"}`}>
                        {e.amountPaise < 0 ? "+" : "−"}{formatINR(e.amountPaise)}
                      </span>
                      <span className="text-text-secondary ml-2 text-xs">{e.reason}</span>
                    </div>
                    <span className="text-text-muted text-xs tabular-nums">
                      {new Date(e.createdAt).toLocaleDateString("en-IN")}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
          </div>
        </PageContainer>
      </main>
    </div>
  );
}
