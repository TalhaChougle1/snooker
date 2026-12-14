"use client";

import { useEffect, useState } from "react";

type Order = { id: string; state: string; tableId: string | null; customerName: string | null; note: string | null; createdAt: string; lines: { nameSnapshot: string; quantity: number }[]; kots: { id: string }[] };

export default function KitchenBoard({ restricted }: { restricted: boolean }) {
  const [orders, setOrders] = useState<Order[]>([]);
  async function load() {
    const res = await fetch("/api/orders");
    if (res.ok) setOrders(await res.json());
  }
  useEffect(() => {
    load();
    const es = new EventSource("/api/events");
    es.onmessage = () => load();
    return () => es.close();
  }, []);
  async function transition(id: string, state: "PREPARING" | "READY" | "SERVED" | "CANCELLED", reason?: string) {
    await fetch(`/api/orders/${id}/state`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ state, reason }) });
    await load();
  }
  const visible = orders.filter(o => o.state !== "SERVED" && o.state !== "CANCELLED");
  return (
    <main className="min-h-screen bg-[#07110d] p-4 text-white">
      <header className="mb-5 flex items-center justify-between"><div><p className="text-sm text-green-300">Kitchen</p><h1 className="text-3xl font-bold">Live Orders</h1></div>{!restricted && <a href="/reception" className="rounded-lg border px-3 py-2">Reception</a>}</header>
      {visible.length === 0 ? <p className="rounded-xl border border-white/10 p-6 text-text-secondary">No live orders</p> : <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {visible.map(order => <article key={order.id} className="rounded-2xl border border-white/10 bg-[#0b1912] p-4">
          <div className="flex justify-between"><strong>{order.state}</strong><span className="text-sm text-gray-300">{order.tableId ? "Table" : "Counter"} • {new Date(order.createdAt).toLocaleTimeString("en-IN")}</span></div>
          {order.customerName && <p className="mt-2 text-sm">{order.customerName}</p>}
          <ul className="my-3 space-y-1">{order.lines.map((line, i) => <li key={i} className="text-lg">{line.quantity}× {line.nameSnapshot}</li>)}</ul>
          {order.note && <p className="mb-3 text-sm text-amber-300">{order.note}</p>}
          <div className="flex flex-wrap gap-2">
            {order.state === "NEW" && <button className="rounded-lg bg-amber-600 px-3 py-2" onClick={() => transition(order.id, "PREPARING")}>Prepare</button>}
            {order.state === "PREPARING" && <button className="rounded-lg bg-green-700 px-3 py-2" onClick={() => transition(order.id, "READY")}>Ready</button>}
            {order.state === "READY" && <button className="rounded-lg bg-blue-700 px-3 py-2" onClick={() => transition(order.id, "SERVED")}>Served</button>}
            {order.state !== "CANCELLED" && <button className="rounded-lg border border-red-400 px-3 py-2 text-red-300" onClick={() => { const reason = window.prompt("Cancellation reason"); if (reason) transition(order.id, "CANCELLED", reason); }}>Cancel</button>}
            {order.kots[0] && <a className="rounded-lg border px-3 py-2" href={`/kitchen/kot/${order.kots[0].id}`} target="_blank">Print KOT</a>}
          </div>
        </article>)}
      </div>}
    </main>
  );
}
