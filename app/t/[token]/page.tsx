"use client";

import { useEffect, useState } from "react";

type PublicData = {
  table: { name: string; type: string; status: string };
  session: { status: string; billingMode: string; startedAt: string; frameCount: number; timerState: { currentFrame: number; frameCount: number } } | null;
  bill: { billNumber: string; outstandingPaise: number; status: string } | null;
};

export default function PublicTablePage({ params }: { params: Promise<{ token: string }> }) {
  const [token, setToken] = useState("");
  const [data, setData] = useState<PublicData | null>(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [payment, setPayment] = useState<{ amountPaise: number; upi: string; qrDataUrl: string; status: string } | null>(null);
  const [foodItems, setFoodItems] = useState("1 x Water");

  useEffect(() => { params.then(({ token: value }) => setToken(value)); }, [params]);
  useEffect(() => {
    if (!token) return;
    const loadData = () => {
      fetch(`/api/public/qr/${encodeURIComponent(token)}`)
        .then(async (res) => { if (!res.ok) throw new Error((await res.json()).error ?? "Invalid QR"); return res.json(); })
        .then(setData)
        .catch((err) => setError(err.message));
    };
    loadData();
    const id = window.setInterval(loadData, 5000);
    return () => window.clearInterval(id);
  }, [token]);

  async function startRequest() {
    setMessage("");
    const res = await fetch(`/api/public/qr/${encodeURIComponent(token)}/start`, {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({}),
    });
    const body = await res.json();
    setMessage(res.ok ? "Start request submitted. Awaiting staff approval." : body.error ?? "Request failed");
  }

  async function requestPayment() {
    setMessage("");
    const res = await fetch(`/api/public/qr/${encodeURIComponent(token)}/payment`, {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({}),
    });
    const body = await res.json();
    if (!res.ok) { setMessage(body.error ?? "Payment unavailable"); return; }
    setPayment(body);
  }

  async function requestFood() {
    setMessage("");
    const items = foodItems.split(",").map((line) => line.trim()).filter(Boolean).map((line) => ({
      name: line.replace(/^\d+\s*[x×]\s*/i, "").trim(),
      quantity: Number(line.match(/^(\d+)\s*[x×]/i)?.[1] ?? 1),
    }));
    const res = await fetch(`/api/public/qr/${encodeURIComponent(token)}/food`, {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ items }),
    });
    const body = await res.json();
    setMessage(res.ok ? "Food request received by staff." : body.error ?? "Food request failed");
  }

  if (error) return <main className="min-h-screen p-6 bg-[#07110d] text-white"><p role="alert">{error}</p></main>;
  if (!data) return <main className="min-h-screen p-6 bg-[#07110d] text-white">Loading table…</main>;

  return (
    <main className="min-h-screen bg-[#07110d] text-[#f4f7f5] p-4">
      <section className="mx-auto max-w-md rounded-2xl border border-white/10 bg-[#0a1711] p-5 space-y-5">
        <header>
          <p className="text-sm text-[#b8c7c0]">{data.table.type === "VIP" ? "VIP table" : "Standard table"}</p>
          <h1 className="text-3xl font-bold">{data.table.name}</h1>
          <p className="mt-1 text-[#3ddc97]">{data.table.status}</p>
        </header>
        {data.table.status === "FREE" && <button onClick={startRequest} className="w-full rounded-xl bg-[#16a06a] px-4 py-4 text-lg font-bold">Request to start</button>}
        {data.session && (
          <div className="space-y-3">
            {data.session.billingMode === "PER_FRAME" && (
              <p className="text-gold-300 font-bold tabular-nums">
                Frame {data.session.timerState.currentFrame || 1} of {data.session.timerState.frameCount || data.session.frameCount}
              </p>
            )}
            {data.bill && <p>Outstanding: ₹{(data.bill.outstandingPaise / 100).toFixed(2)}</p>}
            <label className="block text-sm">Food request
              <input value={foodItems} onChange={(e) => setFoodItems(e.target.value)} className="mt-2 w-full rounded-lg border border-white/20 bg-[#07110d] p-3" />
            </label>
            <button onClick={requestFood} className="w-full rounded-xl border border-[#16a06a] px-4 py-3">Send food request</button>
            {data.bill && <button onClick={requestPayment} className="w-full rounded-xl bg-[#16a06a] px-4 py-3 font-bold">Pay / I have paid</button>}
          </div>
        )}
        {payment && (
          <div className="rounded-xl bg-white p-4 text-center text-[#07110d]">
            <p className="font-bold">Awaiting staff approval</p>
            <p className="mt-1">₹{(payment.amountPaise / 100).toFixed(2)}</p>
            <img src={payment.qrDataUrl} alt="UPI payment QR" className="mx-auto mt-3 h-64 w-64" />
            <a href={payment.upi} className="mt-3 block rounded-lg bg-[#16a06a] px-4 py-3 font-bold text-white">Open UPI app</a>
          </div>
        )}
        {message && <p role="status" className="rounded-lg border border-white/10 p-3 text-[#b8c7c0]">{message}</p>}
      </section>
    </main>
  );
}
