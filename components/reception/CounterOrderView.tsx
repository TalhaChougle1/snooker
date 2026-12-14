"use client";

import { useEffect, useState } from "react";

type Item = { id: string; name: string; pricePaise: number; vipOnly: boolean };
type Category = { id: string; name: string; items: Item[] };

export default function CounterOrderView() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [selected, setSelected] = useState<Record<string, number>>({});
  const [tableId, setTableId] = useState("");
  const [message, setMessage] = useState("");
  useEffect(() => { fetch("/api/menu").then(r => r.ok ? r.json() : []).then(setCategories); }, []);
  async function submit() {
    const items = Object.entries(selected).filter(([, q]) => q > 0).map(([menuItemId, quantity]) => ({ menuItemId, quantity }));
    if (!items.length) return;
    const res = await fetch("/api/orders", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ branchId: "branch-bhayandar", tableId: tableId || undefined, source: "COUNTER", items }) });
    const body = await res.json();
    setMessage(res.ok ? "Order sent to kitchen" : body.error ?? "Order failed");
  }
  return <main className="min-h-screen p-6 text-white"><h1 className="text-2xl font-bold">Counter Food Order</h1><div className="mt-4 grid gap-3 md:grid-cols-2">{categories.map(c => <section key={c.id} className="rounded-xl border border-white/10 p-4"><h2 className="font-bold">{c.name}</h2>{c.items.map(item => <div key={item.id} className="mt-2 flex items-center justify-between"><span>{item.name} — ₹{(item.pricePaise/100).toFixed(2)}{item.vipOnly ? " • VIP" : ""}</span><input aria-label={`Quantity ${item.name}`} type="number" min={0} max={20} className="w-16 rounded border bg-transparent p-2" value={selected[item.id] ?? 0} onChange={e => setSelected(s => ({ ...s, [item.id]: Number(e.target.value) }))}/></div>)}</section>)}</div><label className="mt-4 block">Table ID (optional)<input className="ml-2 rounded border bg-transparent p-2" value={tableId} onChange={e => setTableId(e.target.value)}/></label><button className="mt-4 rounded bg-green-700 px-5 py-3" onClick={submit}>Send to Kitchen</button>{message && <p role="status" className="mt-3">{message}</p>}</main>;
}
