"use client";

import { useCallback, useEffect, useState } from "react";

type Supplier = { id: string; name: string; phone?: string | null };
type StockItem = {
  id: string;
  branchId?: string;
  name: string;
  unit: string;
  quantityBase: number;
  reorderLevel: number;
  costPaise: number;
  supplier?: Supplier | null;
  movements?: Array<{ id: string; type: string; quantityBase: number; beforeQtyBase: number; afterQtyBase: number; note?: string | null; createdAt: string }>;
};

export default function StockView({ isAdmin }: { isAdmin: boolean }) {
  const [items, setItems] = useState<StockItem[]>([]);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [valuation, setValuation] = useState(0);
  const [form, setForm] = useState({ name: "", unit: "pcs", quantityBase: "0", reorderLevel: "100", costPaise: "0", supplierId: "" });
  const [movement, setMovement] = useState({ itemId: "", type: "PURCHASE", quantityBase: "", reason: "" });
  const [message, setMessage] = useState("");
  const [supplierForm, setSupplierForm] = useState({ name: "", phone: "" });

  const load = useCallback(async () => {
    const [stockRes, supplierRes, valueRes] = await Promise.all([
      fetch("/api/stock"),
      fetch("/api/suppliers"),
      fetch("/api/stock?report=valuation"),
    ]);
    if (stockRes.ok) setItems(await stockRes.json());
    if (supplierRes.ok) setSuppliers(await supplierRes.json());
    if (valueRes.ok) setValuation((await valueRes.json()).totalPaise ?? 0);
  }, []);

  useEffect(() => { load(); }, [load]);

  async function createItem(event: React.FormEvent) {
    event.preventDefault();
    if (!isAdmin) return;
    const branchId = items[0]?.branchId ?? "branch-bhayandar";
    const res = await fetch("/api/stock", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        branchId,
        name: form.name,
        unit: form.unit,
        quantityBase: Number(form.quantityBase),
        reorderLevel: Number(form.reorderLevel),
        costPaise: Number(form.costPaise),
        supplierId: form.supplierId || null,
      }),
    });
    setMessage(res.ok ? "Stock item created" : "Could not create stock item");
    if (res.ok) { setForm({ name: "", unit: "pcs", quantityBase: "0", reorderLevel: "100", costPaise: "0", supplierId: "" }); await load(); }
  }

  async function createSupplier(event: React.FormEvent) {
    event.preventDefault();
    if (!isAdmin) return;
    const branchId = items[0]?.branchId ?? "branch-bhayandar";
    const res = await fetch("/api/suppliers", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ branchId, name: supplierForm.name, phone: supplierForm.phone || undefined }),
    });
    setMessage(res.ok ? "Supplier created" : "Could not create supplier");
    if (res.ok) { setSupplierForm({ name: "", phone: "" }); await load(); }
  }

  async function submitMovement(event: React.FormEvent) {
    event.preventDefault();
    if (!movement.itemId || !movement.quantityBase || !movement.reason.trim()) return;
    const res = await fetch(`/api/stock/${movement.itemId}/movement`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        type: movement.type,
        quantityBase: Number(movement.quantityBase),
        reason: movement.reason,
      }),
    });
    setMessage(res.ok ? "Stock movement recorded" : (await res.json()).error ?? "Movement failed");
    if (res.ok) { setMovement({ itemId: "", type: "PURCHASE", quantityBase: "", reason: "" }); await load(); }
  }

  return (
    <div className="space-y-6">
      <div className="grid gap-4 md:grid-cols-3">
        <div className="glass rounded-xl p-4"><p className="text-sm text-text-secondary">Stock valuation</p><p className="mt-1 text-2xl font-bold tabular-nums">₹{(valuation / 100).toLocaleString("en-IN", { minimumFractionDigits: 2 })}</p></div>
        <div className="glass rounded-xl p-4"><p className="text-sm text-text-secondary">Stock items</p><p className="mt-1 text-2xl font-bold">{items.length}</p></div>
        <div className="glass rounded-xl p-4"><p className="text-sm text-text-secondary">Low stock / reorder</p><p className="mt-1 text-2xl font-bold text-amber-300">{items.filter(i => i.quantityBase <= i.reorderLevel).length}</p></div>
      </div>

      {message && <p role="status" className="rounded-lg border border-white/10 bg-black/30 p-3">{message}</p>}

      {isAdmin && (
        <div className="grid gap-4 md:grid-cols-2">
          <form onSubmit={createItem} className="glass rounded-xl p-4 space-y-3">
            <h2 className="font-bold">Add stock item</h2>
            <input aria-label="Stock item name" className="w-full rounded-lg border border-white/10 bg-black/30 p-2" placeholder="Item name" value={form.name} onChange={e => setForm(v => ({ ...v, name: e.target.value }))} required />
            <div className="grid grid-cols-2 gap-2">
              <input aria-label="Unit" className="rounded-lg border border-white/10 bg-black/30 p-2" placeholder="Unit" value={form.unit} onChange={e => setForm(v => ({ ...v, unit: e.target.value }))} />
              <input aria-label="Reorder level" type="number" min="0" className="rounded-lg border border-white/10 bg-black/30 p-2" value={form.reorderLevel} onChange={e => setForm(v => ({ ...v, reorderLevel: e.target.value }))} />
              <input aria-label="Opening stock" type="number" min="0" className="rounded-lg border border-white/10 bg-black/30 p-2" value={form.quantityBase} onChange={e => setForm(v => ({ ...v, quantityBase: e.target.value }))} />
              <input aria-label="Cost price in paise" type="number" min="0" className="rounded-lg border border-white/10 bg-black/30 p-2" value={form.costPaise} onChange={e => setForm(v => ({ ...v, costPaise: e.target.value }))} />
            </div>
            <select aria-label="Supplier" className="w-full rounded-lg border border-white/10 bg-black/30 p-2" value={form.supplierId} onChange={e => setForm(v => ({ ...v, supplierId: e.target.value }))}><option value="">No supplier</option>{suppliers.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}</select>
            <button type="submit" className="rounded-lg bg-green-700 px-4 py-2 font-semibold">Add item</button>
          </form>
          <form onSubmit={createSupplier} className="glass rounded-xl p-4 space-y-3">
            <h2 className="font-bold">Add supplier</h2>
            <input aria-label="Supplier name" className="w-full rounded-lg border border-white/10 bg-black/30 p-2" placeholder="Supplier name" value={supplierForm.name} onChange={e => setSupplierForm(v => ({ ...v, name: e.target.value }))} required />
            <input aria-label="Supplier phone" className="w-full rounded-lg border border-white/10 bg-black/30 p-2" placeholder="Phone" value={supplierForm.phone} onChange={e => setSupplierForm(v => ({ ...v, phone: e.target.value }))} />
            <button type="submit" className="rounded-lg bg-green-700 px-4 py-2 font-semibold">Add supplier</button>
          </form>
        </div>
      )}

      <form onSubmit={submitMovement} className="glass rounded-xl p-4">
        <h2 className="mb-3 font-bold">Record stock movement</h2>
        <div className="grid gap-2 md:grid-cols-4">
          <select aria-label="Stock item" className="rounded-lg border border-white/10 bg-black/30 p-2" value={movement.itemId} onChange={e => setMovement(v => ({ ...v, itemId: e.target.value }))} required><option value="">Select item</option>{items.map(i => <option key={i.id} value={i.id}>{i.name}</option>)}</select>
          <select aria-label="Movement type" className="rounded-lg border border-white/10 bg-black/30 p-2" value={movement.type} onChange={e => setMovement(v => ({ ...v, type: e.target.value }))}><option value="PURCHASE">Purchase in</option><option value="WASTAGE">Wastage</option>{isAdmin && <option value="ADJUSTMENT">Manual adjustment</option>}</select>
          <input aria-label="Quantity" type="number" className="rounded-lg border border-white/10 bg-black/30 p-2" placeholder="Quantity" value={movement.quantityBase} onChange={e => setMovement(v => ({ ...v, quantityBase: e.target.value }))} required />
          <input aria-label="Reason" className="rounded-lg border border-white/10 bg-black/30 p-2" placeholder="Reason" value={movement.reason} onChange={e => setMovement(v => ({ ...v, reason: e.target.value }))} required />
        </div>
        <button type="submit" className="mt-3 rounded-lg border border-green-700 px-4 py-2 font-semibold">Record movement</button>
      </form>

      <div className="overflow-x-auto rounded-xl border border-white/10">
        <table className="w-full text-sm">
          <thead><tr className="text-left text-text-secondary"><th className="p-3">Item</th><th className="p-3">Supplier</th><th className="p-3">Stock</th><th className="p-3">Reorder</th><th className="p-3">Cost</th><th className="p-3">Status</th></tr></thead>
          <tbody>{items.map(item => <tr key={item.id} className="border-t border-white/10"><td className="p-3 font-semibold">{item.name}</td><td className="p-3">{item.supplier?.name ?? "—"}</td><td className="p-3 tabular-nums">{item.quantityBase} {item.unit}</td><td className="p-3 tabular-nums">{item.reorderLevel} {item.unit}</td><td className="p-3 tabular-nums">{isAdmin ? `₹${(item.costPaise / 100).toFixed(2)}` : "Restricted"}</td><td className="p-3"><span className={item.quantityBase <= item.reorderLevel ? "text-amber-300" : "text-green-300"}>{item.quantityBase <= item.reorderLevel ? "Reorder" : "OK"}</span></td></tr>)}</tbody>
        </table>
      </div>
      <div className="glass rounded-xl p-4">
        <h2 className="mb-3 font-bold">Recent movement history</h2>
        <div className="space-y-2">
          {items.flatMap(item => (item.movements ?? []).map(m => (
            <div key={m.id} className="grid gap-1 border-b border-white/10 pb-2 text-sm md:grid-cols-5">
              <strong>{item.name}</strong>
              <span>{m.type.replaceAll("_", " ")}</span>
              <span className="tabular-nums">{m.beforeQtyBase} → {m.afterQtyBase} {item.unit}</span>
              <span>{m.note ?? "—"}</span>
              <span className="text-text-secondary">{new Date(m.createdAt).toLocaleString("en-IN")}</span>
            </div>
          ))).slice(0, 20)}
          {!items.some(item => (item.movements?.length ?? 0) > 0) && <p className="text-text-secondary">No movements recorded.</p>}
        </div>
      </div>
    </div>
  );
}
