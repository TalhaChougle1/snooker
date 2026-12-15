"use client";

import { useState } from "react";
import AdminShell from "@/components/admin/AdminShell";
import { useLanguage } from "@/components/operations/LanguageProvider";
import { useToast } from "@/components/ui/Toast";

export default function SubscriptionView() {
  const { t } = useLanguage();
  const { toast } = useToast();
  const [plan, setPlan] = useState("Growth");
  const [loading, setLoading] = useState(false);

  async function mockUpgrade() {
    setLoading(true);
    await new Promise(resolve => setTimeout(resolve, 450));
    setPlan("Scale");
    setLoading(false);
    toast("Mock upgrade completed", "success");
  }

  return (
    <AdminShell adminName="Vikram Malhotra" title={t("subscription")} subtitle="The Ace Lounge demo billing">
      <div className="grid gap-6 lg:grid-cols-3">
        <section className="glass rounded-2xl p-6 lg:col-span-2">
          <p className="text-xs uppercase tracking-widest text-gold-300">{t("plan")}</p>
          <h2 className="mt-2 font-display text-3xl text-text-primary">{plan} Plan</h2>
          <p className="mt-2 text-text-secondary">₹4,999 / month · paid annually by mock checkout</p>
          <div className="mt-5 rounded-xl border border-gold-400/20 p-4">
            <p className="text-sm text-text-secondary">{t("renewalDate")}</p>
            <p className="mt-1 text-lg font-semibold text-text-primary">31 January 2027</p>
          </div>
          <button type="button" onClick={mockUpgrade} disabled={loading} className="btn-primary mt-6 min-h-11 px-5">
            {loading ? "Processing…" : `${t("upgrade")} to Scale`}
          </button>
        </section>

        <section className="glass rounded-2xl p-6">
          <h2 className="font-display text-xl">{t("usage")}</h2>
          <dl className="mt-4 space-y-4 text-sm">
            <div className="flex justify-between"><dt className="text-text-secondary">Tables</dt><dd className="font-semibold">11 / 20</dd></div>
            <div className="flex justify-between"><dt className="text-text-secondary">Staff</dt><dd className="font-semibold">5 / 10</dd></div>
            <div className="flex justify-between"><dt className="text-text-secondary">Branches</dt><dd className="font-semibold">2 / 5</dd></div>
          </dl>
        </section>

        <section className="glass rounded-2xl p-6 lg:col-span-3">
          <h2 className="font-display text-xl">{t("invoices")}</h2>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-sm">
              <thead><tr className="text-left text-text-secondary"><th className="p-3">Invoice</th><th className="p-3">Date</th><th className="p-3">Amount</th><th className="p-3">Status</th></tr></thead>
              <tbody>
                <tr className="border-t border-white/10"><td className="p-3">ACE-SUB-2026-003</td><td className="p-3">31 Dec 2026</td><td className="p-3">₹4,999</td><td className="p-3 text-green-300">Paid</td></tr>
                <tr className="border-t border-white/10"><td className="p-3">ACE-SUB-2026-002</td><td className="p-3">30 Nov 2026</td><td className="p-3">₹4,999</td><td className="p-3 text-green-300">Paid</td></tr>
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </AdminShell>
  );
}
