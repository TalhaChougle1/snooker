"use client";

import { useEffect, useState } from "react";
import { ArrowLeft, Search, Users } from "lucide-react";
import PageContainer from "@/components/ui/PageContainer";
import EmptyState from "@/components/ui/EmptyState";

type Customer = {
  id: string; name: string; email: string; phone: string | null;
  creditBalancePaise: number; hasDues: boolean;
  membership: { tier: string } | null;
};

function formatINR(p: number) { return `₹${(p / 100).toLocaleString("en-IN", { maximumFractionDigits: 0 })}`; }

export default function CustomersView() {
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [q, setQ] = useState("");

  useEffect(() => {
    const params = q ? `?q=${encodeURIComponent(q)}` : "";
    fetch(`/api/customers${params}`).then(r => r.json()).then(d => setCustomers(Array.isArray(d) ? d : []));
  }, [q]);

  return (
    <div className="min-h-screen flex flex-col">
      <header className="sticky top-0 z-20 glass-dark">
        <div className="max-w-[1360px] mx-auto w-full px-4 md:px-6 py-3 flex items-center gap-3">
          <a href="/reception" className="btn-secondary px-3 py-2 rounded-xl text-xs font-medium inline-flex items-center gap-1.5 min-h-[38px]">
            <ArrowLeft size={14} /> Reception
          </a>
          <h1 className="font-display text-lg font-bold text-text-primary">Customers</h1>
        </div>
      </header>

      <main className="flex-1">
        <PageContainer className="space-y-5">
          <div className="glass p-4">
            <div className="relative flex gap-2">
              <Search size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-text-muted pointer-events-none" />
              <input
                placeholder="Search by name, email or phone…"
                value={q}
                onChange={e => setQ(e.target.value)}
                className="w-full felt-input pl-9 pr-4 py-2.5 text-sm"
              />
              <a href="/api/customers/export" className="btn-secondary px-3 py-2 rounded-xl text-xs flex items-center">CSV</a>
            </div>
          </div>

          {customers.length === 0 ? (
            <div className="glass p-6">
              <EmptyState icon={Users} title="No customers found" description="Try another search term." />
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {customers.map(c => (
                <div key={c.id} className="glass glass-hover px-5 py-4 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-text-primary font-semibold flex items-center gap-2 flex-wrap">
                      <span>{c.name}</span>
                      {c.hasDues && (
                        <span className="bg-danger-bg border border-danger-border text-danger-text text-[11px] px-2 py-0.5 rounded-full tabular-nums">
                          Dues: {formatINR(c.creditBalancePaise)}
                        </span>
                      )}
                      {c.membership && (
                        <span className={`text-[11px] px-2 py-0.5 rounded-full border tier-${c.membership.tier}`}>
                          {c.membership.tier}
                        </span>
                      )}
                    </div>
                    <div className="text-text-muted text-xs mt-1 truncate">{c.email} · {c.phone ?? "—"}</div>
                  </div>
                  <a href={`/reception/customers/${c.id}`} className="btn-secondary px-3 py-2 rounded-xl text-xs font-medium flex-shrink-0 min-h-[36px] flex items-center">
                    View →
                  </a>
                </div>
              ))}
            </div>
          )}
        </PageContainer>
      </main>
    </div>
  );
}
