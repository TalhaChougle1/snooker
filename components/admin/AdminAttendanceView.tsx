"use client";

import { useEffect, useState } from "react";
import AdminShell from "@/components/admin/AdminShell";

type Entry = { id: string; date: string; status: string; checkInAt: string|null; checkOutAt: string|null; workedMinutes: number; isLate: boolean; isEarlyLeave: boolean; leaveMarked: boolean; user: { name: string } };

export default function AdminAttendanceView({ adminName }: { adminName: string }) {
  const [entries, setEntries] = useState<Entry[]>([]);
  const [staff, setStaff] = useState<{ id:string; name:string }[]>([]);
  const [month, setMonth] = useState(new Date().toISOString().slice(0, 7));
  const [userId, setUserId] = useState("");
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [reason, setReason] = useState("");

  async function load() {
    const [attendance, staffRes] = await Promise.all([
      fetch(`/api/admin/attendance?month=${month}`).then(r => r.json()),
      fetch("/api/admin/staff").then(r => r.json()),
    ]);
    setEntries(Array.isArray(attendance) ? attendance : []);
    setStaff(Array.isArray(staffRes) ? staffRes : []);
  }
  useEffect(() => { load(); }, [month]);

  async function markLeave(e: React.FormEvent) {
    e.preventDefault();
    await fetch("/api/admin/attendance", { method:"POST", headers:{ "Content-Type":"application/json" }, body: JSON.stringify({ userId, date, reason }) });
    await load();
  }

  return (
    <AdminShell adminName={adminName} title="Attendance" subtitle="Full staff attendance and leave" onRefresh={load}>
      <form onSubmit={markLeave} className="glass p-5 grid grid-cols-1 md:grid-cols-4 gap-3">
        <select value={userId} onChange={e=>setUserId(e.target.value)} required className="felt-input px-3 py-2.5"><option value="">Select staff</option>{staff.map(s=><option key={s.id} value={s.id}>{s.name}</option>)}</select>
        <input type="date" value={date} onChange={e=>setDate(e.target.value)} required className="felt-input px-3 py-2.5" />
        <input value={reason} onChange={e=>setReason(e.target.value)} placeholder="Leave reason" className="felt-input px-3 py-2.5" />
        <button className="btn-primary rounded-xl px-4 py-2.5">Mark Leave</button>
      </form>
      <div className="glass overflow-x-auto">
        <div className="p-4 flex justify-between"><h2 className="font-semibold">Monthly Attendance</h2><input type="month" value={month} onChange={e=>setMonth(e.target.value)} className="felt-input px-3 py-2" /></div>
        <table className="w-full text-sm"><thead><tr><th className="text-left p-3">Staff</th><th>Date</th><th>Status</th><th>Hours</th><th>Flags</th></tr></thead>
          <tbody>{entries.map(e=><tr key={e.id} className="border-t border-white/10"><td className="p-3">{e.user.name}</td><td className="p-3">{new Date(e.date).toLocaleDateString("en-IN")}</td><td className="p-3">{e.leaveMarked?"Leave":e.status}</td><td className="p-3 tabular-nums">{(e.workedMinutes/60).toFixed(1)}h</td><td className="p-3">{[e.isLate?"Late":"",e.isEarlyLeave?"Early leave":""].filter(Boolean).join(", ")||"—"}</td></tr>)}</tbody>
        </table>
      </div>
    </AdminShell>
  );
}
