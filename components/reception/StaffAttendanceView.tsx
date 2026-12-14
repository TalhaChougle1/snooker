"use client";

import { useEffect, useState } from "react";

type Entry = { id:string; date:string; checkInAt:string|null; checkOutAt:string|null; workedMinutes:number; isLate:boolean; isEarlyLeave:boolean; status:string };

export default function StaffAttendanceView({ staffName }: { staffName:string }) {
  const [entries,setEntries]=useState<Entry[]>([]);
  const [pin,setPin]=useState("");
  const [message,setMessage]=useState("");
  async function load(){ const r=await fetch("/api/staff/attendance"); const data=await r.json(); setEntries(Array.isArray(data)?data:[]); }
  useEffect(()=>{ load(); },[]);
  async function action(action:"check-in"|"check-out"){
    const r=await fetch("/api/staff/attendance",{method:"POST",headers:{ "Content-Type":"application/json" },body:JSON.stringify({action,pin:pin||undefined})});
    const d=await r.json();
    setMessage(r.ok ? (action==="check-in"?"Checked in":"Checked out") : d.error||"Failed");
    if(r.ok) await load();
  }
  return <main className="min-h-screen p-4 md:p-8"><div className="max-w-4xl mx-auto space-y-6"><header className="glass p-5"><h1 className="text-xl font-bold">My Attendance</h1><p className="text-text-muted">{staffName}</p></header>
    <div className="glass p-5 flex flex-wrap gap-3"><input type="password" value={pin} onChange={e=>setPin(e.target.value)} placeholder="Optional PIN" className="felt-input px-3 py-2.5" /><button onClick={()=>action("check-in")} className="btn-primary px-5 py-2.5 rounded-xl">Check In</button><button onClick={()=>action("check-out")} className="btn-secondary px-5 py-2.5 rounded-xl">Check Out</button>{message&&<span className="self-center">{message}</span>}</div>
    <div className="glass overflow-x-auto"><table className="w-full text-sm"><thead><tr><th className="text-left p-3">Date</th><th>Check in</th><th>Check out</th><th>Hours</th><th>Flags</th></tr></thead><tbody>{entries.map(e=><tr key={e.id} className="border-t border-white/10"><td className="p-3">{new Date(e.date).toLocaleDateString("en-IN")}</td><td className="p-3">{e.checkInAt?new Date(e.checkInAt).toLocaleTimeString("en-IN",{hour:"2-digit",minute:"2-digit"}):"—"}</td><td className="p-3">{e.checkOutAt?new Date(e.checkOutAt).toLocaleTimeString("en-IN",{hour:"2-digit",minute:"2-digit"}):"—"}</td><td className="p-3">{(e.workedMinutes/60).toFixed(1)}h</td><td className="p-3">{[e.isLate?"Late":"",e.isEarlyLeave?"Early leave":""].filter(Boolean).join(", ")||"—"}</td></tr>)}</tbody></table></div>
  </div></main>;
}
