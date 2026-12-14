"use client";

import { useEffect, useState } from "react";
import AdminShell from "./AdminShell";

type Category = { id: string; name: string; items: Item[] };
type Item = { id: string; name: string; pricePaise: number; isAvailable: boolean; vipOnly: boolean; photoPath: string | null };

export default function AdminMenuView() {
  const [categories, setCategories] = useState<Category[]>([]);
  async function load() { const res = await fetch("/api/menu"); if (res.ok) setCategories(await res.json()); }
  useEffect(() => { load(); }, []);
  async function toggle(item: Item) {
    await fetch(`/api/menu/${item.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ isAvailable: !item.isAvailable }) });
    load();
  }
  async function vip(item: Item) {
    await fetch(`/api/menu/${item.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ vipOnly: !item.vipOnly }) });
    load();
  }
  return <AdminShell adminName="Administrator" title="Food Menu" subtitle="Categories, pricing and availability"><section className="space-y-4">
    <div className="rounded-xl border border-white/10 p-4"><p className="mb-3 font-bold">Menu categories</p>{categories.map(c => <div key={c.id} className="mb-4"><h3 className="text-lg font-bold">{c.name}</h3><div className="mt-2 grid gap-2 md:grid-cols-2">{c.items.map(item => <div key={item.id} className="flex items-center justify-between rounded-lg border border-white/10 p-3">
      <div><strong>{item.name}</strong><p>₹{(item.pricePaise / 100).toFixed(2)} {item.vipOnly ? "• VIP only" : ""}</p></div>
      <div className="flex gap-2"><button onClick={() => vip(item)} className="rounded border px-2 py-1">VIP</button><button onClick={() => toggle(item)} className="rounded border px-2 py-1">{item.isAvailable ? "Available" : "Unavailable"}</button></div>
    </div>)}</div></div>)}</div>
    <p className="text-sm text-text-secondary">Photo upload foundation: menu photo paths are accepted and validated by API. Seeded menu items include no remote upload dependency.</p>
  </section></AdminShell>;
}
