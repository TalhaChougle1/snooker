"use client";

import { useEffect, useState } from "react";
import AdminShell from "@/components/admin/AdminShell";
import { useToast } from "@/components/ui/Toast";

type Offer = {
  id: string; name: string; kind: "PERCENTAGE" | "FLAT"; percentage: number;
  valuePaise: number; applicability: "TABLE" | "FOOD" | "BOTH"; isActive: boolean;
  couponCode: string | null; validFrom: string; validUntil: string;
};

export default function AdminOffersView({ adminName }: { adminName: string }) {
  const { toast } = useToast();
  const [offers, setOffers] = useState<Offer[]>([]);
  const [form, setForm] = useState({
    name: "", kind: "PERCENTAGE", percentage: 10, valuePaise: 0,
    applicability: "TABLE", couponCode: "", validFrom: "2026-12-14",
    validUntil: "2027-01-13",
  });
  const load = () => fetch("/api/offers").then((r) => r.json()).then((d) => setOffers(Array.isArray(d) ? d : []));
  useEffect(() => { load(); }, []);
  async function save() {
    const res = await fetch("/api/offers", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...form,
        percentage: Number(form.percentage),
        valuePaise: Number(form.valuePaise) * 100,
        couponCode: form.couponCode || null,
        validFrom: `${form.validFrom}T00:00:00+05:30`,
        validUntil: `${form.validUntil}T23:59:59+05:30`,
      }),
    });
    if (res.ok) { toast("Offer saved"); load(); } else toast("Could not save offer", "error");
  }
  return (
    <AdminShell adminName={adminName} title="Offers" subtitle="Create and manage best-of discounts" onRefresh={load}>
      <div className="glass p-5 space-y-4">
        <h2 className="font-display text-lg font-bold">Create offer</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <input className="felt-input px-3 py-2" placeholder="Offer name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          <select className="felt-input px-3 py-2" aria-label="Offer discount kind" value={form.kind} onChange={(e) => setForm({ ...form, kind: e.target.value })}>
            <option value="PERCENTAGE">Percentage</option><option value="FLAT">Flat amount</option>
          </select>
          <select className="felt-input px-3 py-2" aria-label="Offer applicability" value={form.applicability} onChange={(e) => setForm({ ...form, applicability: e.target.value })}>
            <option value="TABLE">Table</option><option value="FOOD">Food</option><option value="BOTH">Table and food</option>
          </select>
          {form.kind === "PERCENTAGE"
            ? <input className="felt-input px-3 py-2" type="number" min="0" max="100" aria-label="Percentage" value={form.percentage} onChange={(e) => setForm({ ...form, percentage: Number(e.target.value) })} />
            : <input className="felt-input px-3 py-2" type="number" min="0" aria-label="Flat amount in rupees" value={form.valuePaise} onChange={(e) => setForm({ ...form, valuePaise: Number(e.target.value) })} />}
          <input className="felt-input px-3 py-2" placeholder="Coupon (optional)" value={form.couponCode} onChange={(e) => setForm({ ...form, couponCode: e.target.value })} />
          <input className="felt-input px-3 py-2" type="date" aria-label="Valid from" value={form.validFrom} onChange={(e) => setForm({ ...form, validFrom: e.target.value })} />
          <input className="felt-input px-3 py-2" type="date" aria-label="Valid until" value={form.validUntil} onChange={(e) => setForm({ ...form, validUntil: e.target.value })} />
        </div>
        <button type="button" className="btn-primary px-4 py-2 rounded-xl" onClick={save} disabled={!form.name}>Save offer</button>
      </div>
      <div className="glass overflow-x-auto">
        <table className="w-full text-sm">
          <thead><tr><th className="text-left p-4">Offer</th><th>Discount</th><th>Applicability</th><th>Coupon</th><th>Status</th></tr></thead>
          <tbody>{offers.map((offer) => (
            <tr key={offer.id} className="border-t border-white/10">
              <td className="p-4">{offer.name}</td>
              <td className="p-4">{offer.kind === "PERCENTAGE" ? `${offer.percentage}%` : `₹${(offer.valuePaise / 100).toLocaleString("en-IN")}`}</td>
              <td className="p-4">{offer.applicability}</td><td className="p-4">{offer.couponCode ?? "—"}</td>
              <td className="p-4">{offer.isActive ? "Active" : "Inactive"}</td>
            </tr>
          ))}</tbody>
        </table>
      </div>
    </AdminShell>
  );
}
