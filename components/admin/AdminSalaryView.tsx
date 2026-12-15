"use client";

import { useEffect, useState } from "react";
import AdminShell from "@/components/admin/AdminShell";

type Slip = { id:string; baseSalaryPaise:number; attendancePayPaise:number; workedMinutes:number; advancesPaise:number; deductionsPaise:number; incentivesPaise:number; netPayPaise:number; paidAt:string|null; user:{name:string} };
type Run = { id:string; branchId:string; month:string; status:string; slips:Slip[] };

const rupees = (paise:number) => `₹${(paise/100).toLocaleString("en-IN", {minimumFractionDigits:2, maximumFractionDigits:2})}`;

export default function AdminSalaryView({ adminName }: { adminName:string }) {
  const [runs,setRuns]=useState<Run[]>([]);
  const [month,setMonth]=useState(new Date().toISOString().slice(0,7));
  const [branchId,setBranchId]=useState("branch-bhayandar");

  async function load() { const r=await fetch(`/api/admin/salary?month=${month}`); const data=await r.json(); setRuns(Array.isArray(data) ? data : []); }
  useEffect(()=>{ load(); },[month]);
  async function createRun() {
    const r=await fetch("/api/admin/salary",{method:"POST",headers:{ "Content-Type":"application/json" },body:JSON.stringify({branchId,month})});
    if(r.ok) await load();
  }
  async function pay(slipId:string) {
    const r=await fetch(`/api/admin/salary/${slipId}/pay`,{method:"POST"});
    if(r.ok) await load();
  }

  return <AdminShell adminName={adminName} title="Salary" subtitle="Monthly salary runs and slips" onRefresh={load}>
    <div className="glass p-5 flex flex-wrap gap-3 items-end">
      <label className="text-sm">Month<input type="month" value={month} onChange={e=>setMonth(e.target.value)} className="felt-input block mt-1 px-3 py-2" /></label>
      <label className="text-sm">Branch<select value={branchId} onChange={e=>setBranchId(e.target.value)} className="felt-input block mt-1 px-3 py-2"><option value="branch-bhayandar">The Ace Lounge, Bhayandar</option><option value="branch-mira-road">The Ace Lounge, Mira Road</option></select></label>
      <button onClick={createRun} className="btn-primary rounded-xl px-5 py-2.5">Create / Refresh Run</button>
    </div>
    {runs.map(run=><div key={run.id} className="glass p-5"><div className="flex justify-between mb-4"><h2 className="font-semibold">{run.month}</h2><span>{run.status}</span></div>
      <div className="overflow-x-auto"><table className="w-full text-sm"><thead><tr><th className="text-left p-3">Staff</th><th>Base</th><th>Attendance</th><th>Worked</th><th>Advances</th><th>Deductions</th><th>Incentives</th><th>Net</th><th>Action</th></tr></thead>
      <tbody>{run.slips.map(s=><tr key={s.id} className="border-t border-white/10"><td className="p-3">{s.user.name}</td><td className="p-3">{rupees(s.baseSalaryPaise)}</td><td className="p-3">{rupees(s.attendancePayPaise)}</td><td className="p-3">{(s.workedMinutes/60).toFixed(1)}h</td><td className="p-3">{rupees(s.advancesPaise)}</td><td className="p-3">{rupees(s.deductionsPaise)}</td><td className="p-3">{rupees(s.incentivesPaise)}</td><td className="p-3 font-bold">{rupees(s.netPayPaise)}</td><td className="p-3 flex gap-2"><a href={`/api/admin/salary/${s.id}/print`} target="_blank" className="btn-secondary px-3 py-1.5 rounded-lg">Print PDF</a>{!s.paidAt&&<button onClick={()=>pay(s.id)} className="btn-gold px-3 py-1.5 rounded-lg">Mark Paid</button>}</td></tr>)}</tbody></table></div>
    </div>)}
  </AdminShell>;
}
