"use client";

import { useCallback, useEffect, useState } from "react";
import AdminShell from "./AdminShell";

type ReportData = {
  date: string;
  to: string;
  totals: {
    opening: string | null; closing: string | null; sessionCount: number; voidCount: number;
    tableRevenuePaise: number; foodRevenuePaise: number; grossRevenuePaise: number;
    paymentSplit: Record<string, number>; creditPaise: number; discountsPaise: number;
    refundsPaise: number; staffTotals: Array<{ name: string; revenuePaise: number }>;
    topTables: Array<{ id: string; name: string; revenuePaise: number }>;
  };
  gst: { taxableTablePaise: number; taxableFoodPaise: number; cgstPaise: number; sgstPaise: number; invoiceCount: number };
  invoices: Array<{ id: string; billNumber: string; createdAt: string; taxableTablePaise: number; taxableFoodPaise: number; cgstPaise: number; sgstPaise: number; totalPaise: number }>;
  sessionDetails: Array<{ id: string; tableName: string; startedAt: string; endedAt: string | null; isVoided: boolean; bill: { billNumber: string; totalPaise: number; status: string } | null }>;
  insights: { cards: Array<{ title: string; detail: string; severity: string; link: string }>; suggestedActions: string[] };
  close: { expectedCashPaise: number; countedCashPaise: number; differencePaise: number; status: string } | null;
  branches: Array<{ id: string; name: string }>;
};

const inr = (paise: number) => `₹${(paise / 100).toLocaleString("en-IN", { minimumFractionDigits: 2 })}`;

export default function ReportsView({ adminName }: { adminName: string }) {
  const today = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
  const [date, setDate] = useState(today);
  const [to, setTo] = useState(today);
  const [counted, setCounted] = useState("");
  const [reopenReason, setReopenReason] = useState("");
  const [message, setMessage] = useState("");
  const [data, setData] = useState<ReportData | null>(null);
  const [branch, setBranch] = useState("all");

  const load = useCallback(async () => {
    const res = await fetch(`/api/admin/reports?date=${encodeURIComponent(date)}&to=${encodeURIComponent(to)}&branch=${encodeURIComponent(branch)}`);
    if (res.ok) setData(await res.json());
  }, [date, to, branch]);

  useEffect(() => { load(); }, [load]);

  async function closeDay() {
    const res = await fetch("/api/admin/reports/day-close", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ date, countedCashPaise: Math.round(Number(counted) * 100) }) });
    const body = await res.json().catch(() => ({}));
    setMessage(res.ok ? "Day closed and locked." : body.error ?? "Unable to close day.");
    if (res.ok) load();
  }

  async function reopenDay() {
    const res = await fetch("/api/admin/reports/day-close", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ date, reason: reopenReason }) });
    const body = await res.json().catch(() => ({}));
    setMessage(res.ok ? "Day reopened for correction." : body.error ?? "Unable to reopen day.");
    if (res.ok) load();
  }

  const t = data?.totals;
  return (
    <AdminShell adminName={adminName} title="Reports & Insights" subtitle="Daily operations, GST, day close and recommendations" onRefresh={load}>
      <div className="flex flex-wrap gap-3 items-end">
        <label className="text-sm text-text-secondary">From <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="ml-2 px-3 py-2 rounded-lg bg-black/30 border border-white/10" /></label>
        <label className="text-sm text-text-secondary">To <input type="date" value={to} onChange={(e) => setTo(e.target.value)} className="ml-2 px-3 py-2 rounded-lg bg-black/30 border border-white/10" /></label>
        <select value={branch} onChange={(e) => setBranch(e.target.value)} className="px-3 py-2 rounded-lg bg-black/30 border border-white/10" aria-label="Branch filter">
          <option value="all">All branches</option>
          {data?.branches.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
        </select>
        <a href={`/api/admin/reports/export?format=csv&date=${date}&to=${to}&branch=${branch}`} className="px-4 py-2 rounded-lg bg-emerald-700 text-white">Export CSV</a>
        <a target="_blank" href={`/api/admin/reports/export?format=pdf&date=${date}&to=${to}&branch=${branch}`} className="px-4 py-2 rounded-lg bg-amber-700 text-white">PDF / Print</a>
      </div>

      {t && (
        <>
          <section className="grid grid-cols-2 md:grid-cols-4 gap-3">
            {[["Opening", t.opening ? new Date(t.opening).toLocaleTimeString("en-IN") : "—"], ["Closing", t.closing ? new Date(t.closing).toLocaleTimeString("en-IN") : "—"], ["Sessions", String(t.sessionCount)], ["Void count", String(t.voidCount)], ["Table revenue", inr(t.tableRevenuePaise)], ["Food revenue", inr(t.foodRevenuePaise)], ["Gross", inr(t.grossRevenuePaise)], ["Discounts", inr(t.discountsPaise)], ["Credit", inr(t.creditPaise)], ["Refunds", inr(t.refundsPaise)]].map(([label, value]) => (
              <div key={label} className="glass p-4 rounded-xl"><p className="text-xs text-text-muted">{label}</p><p className="text-xl font-bold tabular-nums">{value}</p></div>
            ))}
          </section>
          <section className="grid md:grid-cols-3 gap-4">
            <div className="glass p-5 rounded-xl"><h2 className="font-bold mb-3">Payment split</h2>{Object.entries(t.paymentSplit).map(([method, amount]) => <p key={method} className="flex justify-between"><span>{method}</span><b>{inr(amount)}</b></p>)}</div>
            <div className="glass p-5 rounded-xl"><h2 className="font-bold mb-3">Staff totals</h2>{t.staffTotals.map((s) => <p key={s.name} className="flex justify-between"><span>{s.name}</span><b>{inr(s.revenuePaise)}</b></p>)}</div>
            <div className="glass p-5 rounded-xl"><h2 className="font-bold mb-3">Top tables</h2>{t.topTables.slice(0, 5).map((table, i) => <p key={table.id} className="flex justify-between"><span>{i + 1}. {table.name}</span><b>{inr(table.revenuePaise)}</b></p>)}</div>
          </section>
        </>
      )}

      {data && (
        <section className="glass p-5 rounded-xl">
          <h2 className="font-bold mb-3">GST & invoices</h2>
          <p>Table taxable {inr(data.gst.taxableTablePaise)} · Food taxable {inr(data.gst.taxableFoodPaise)}</p>
          <p>CGST {inr(data.gst.cgstPaise)} · SGST {inr(data.gst.sgstPaise)} · {data.gst.invoiceCount} invoices</p>
          <p className="text-xs text-text-muted mt-2">18% table GST and 5% food GST. Tax-inclusive/exclusive follows Club Settings. GST information is indicative; confirm with your CA.</p>
          <div className="mt-3 overflow-x-auto"><table className="w-full text-sm"><thead><tr><th>Invoice</th><th>Date</th><th>Table GST</th><th>Food GST</th><th>CGST</th><th>SGST</th><th>Total</th></tr></thead><tbody>{data.invoices.map((b) => <tr key={b.id}><td>{b.billNumber}</td><td>{new Date(b.createdAt).toLocaleDateString("en-IN")}</td><td>{inr(b.taxableTablePaise)}</td><td>{inr(b.taxableFoodPaise)}</td><td>{inr(b.cgstPaise)}</td><td>{inr(b.sgstPaise)}</td><td>{inr(b.totalPaise)}</td></tr>)}</tbody></table></div>
        </section>
      )}

      <section className="grid md:grid-cols-2 gap-4">
        <div className="glass p-5 rounded-xl">
          <h2 className="font-bold mb-3">Day close</h2>
          {data?.close ? <p className={data.close.status === "CLOSED" ? "text-green-300" : "text-amber-300"}>{data.close.status === "CLOSED" ? "Locked" : "Reopened"} · Expected {inr(data.close.expectedCashPaise)} · Counted {inr(data.close.countedCashPaise)} · Difference {inr(data.close.differencePaise)}</p> : <p className="text-text-muted">Open day</p>}
          {data?.close?.status !== "CLOSED" && <div className="mt-3 flex gap-2"><input aria-label="Counted cash" type="number" step="0.01" value={counted} onChange={(e) => setCounted(e.target.value)} placeholder="Counted cash" className="px-3 py-2 rounded-lg bg-black/30 border border-white/10" /><button onClick={closeDay} className="px-4 py-2 rounded-lg bg-emerald-700">Close & lock</button></div>}
          {data?.close?.status === "CLOSED" && <div className="mt-3 flex gap-2"><input aria-label="Reopen reason" value={reopenReason} onChange={(e) => setReopenReason(e.target.value)} placeholder="Reopen reason" className="flex-1 px-3 py-2 rounded-lg bg-black/30 border border-white/10" /><button onClick={reopenDay} className="px-4 py-2 rounded-lg bg-amber-700">Reopen</button></div>}
          {message && <p className="mt-3 text-sm text-text-secondary">{message}</p>}
        </div>
        <div className="glass p-5 rounded-xl">
          <h2 className="font-bold mb-3">Past-day sessions</h2>
          {data?.sessionDetails.map((s) => <div key={s.id} className="border-b border-white/10 py-2 flex justify-between"><span>{s.tableName} · {new Date(s.startedAt).toLocaleTimeString("en-IN")}</span><b>{s.bill ? `${s.bill.billNumber} · ${inr(s.bill.totalPaise)}` : s.isVoided ? "VOID" : "No bill"}</b></div>)}
        </div>
      </section>

      {data && <section className="grid md:grid-cols-2 gap-4">
        {data.insights.cards.map((card) => <a key={card.title} href={card.link} className="glass p-4 rounded-xl"><b>{card.title}</b><p className="text-sm text-text-secondary">{card.detail}</p></a>)}
        <div className="glass p-4 rounded-xl md:col-span-2"><h2 className="font-bold mb-2">3 suggested actions</h2>{data.insights.suggestedActions.map((action, i) => <p key={action}>{i + 1}. {action}</p>)}</div>
      </section>}
    </AdminShell>
  );
}
