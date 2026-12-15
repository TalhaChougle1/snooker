"use client";

import { useEffect, useState, useCallback } from "react";
import { UserCog, Plus, KeyRound, Lock } from "lucide-react";
import AdminShell from "@/components/admin/AdminShell";
import PasswordInput from "@/components/ui/PasswordInput";
import EmptyState from "@/components/ui/EmptyState";
import { SkeletonCard } from "@/components/ui/Skeleton";
import { useToast } from "@/components/ui/Toast";

type StaffMember = {
  id: string; name: string; email: string; phone: string | null;
  role: string; branchId: string | null; disabledAt: string | null;
  staffProfile?: { baseSalaryPaise: number } | null;
  wrongCreditAttempts: number; creditLockedUntil: string | null;
  _count: { staffTableSessions: number; creditEntriesIssued: number };
};

export default function AdminStaffView({ adminName }: { adminName: string }) {
  const { toast } = useToast();
  const [staff, setStaff] = useState<StaffMember[]>([]);
  const [loading, setLoading] = useState(true);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [creditPassword, setCreditPassword] = useState("");
  const [role, setRole] = useState("STAFF");
  const [branchId, setBranchId] = useState("branch-bhayandar");
  const [baseSalaryPaise, setBaseSalaryPaise] = useState("2500000");
  const [pin, setPin] = useState("");
  const [branches, setBranches] = useState<{ id: string; name: string }[]>([]);
  const [resetTarget, setResetTarget] = useState<{ id: string; name: string; kind: "login" | "credit" } | null>(null);
  const [resetPw, setResetPw] = useState("");

  const load = useCallback(() => {
    setLoading(true);
    fetch("/api/admin/staff")
      .then(r => r.json())
      .then(d => {
        setStaff(Array.isArray(d) ? d : []);
        setLoading(false);
      });
  }, []);

  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    fetch("/api/branches").then(r => r.json()).then(d => setBranches(Array.isArray(d) ? d : [])).catch(() => {});
  }, []);

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/admin/staff", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, email, phone: phone || undefined, password, creditPassword: creditPassword || undefined, role, branchId, baseSalaryPaise: Number(baseSalaryPaise) || 0, pin: pin || undefined }),
    });
    const d = await res.json().catch(() => ({}));
    if (res.ok) {
      toast(`Added ${d.name} to reception staff`);
      setName(""); setEmail(""); setPhone(""); setPassword(""); setCreditPassword("");
      load();
    } else {
      toast(d.error ?? "Failed to add staff", "error");
    }
  }

  async function handleReset(e: React.FormEvent) {
    e.preventDefault();
    if (!resetTarget) return;
    const res = await fetch(`/api/admin/staff/${resetTarget.id}/reset-password`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ newPassword: resetPw, kind: resetTarget.kind }),
    });
    if (res.ok) {
      toast(`Updated ${resetTarget.kind} password for ${resetTarget.name}`);
      setResetTarget(null);
      setResetPw("");
      load();
    } else {
      toast("Failed to reset password", "error");
    }
  }

  return (
    <AdminShell
      adminName={adminName}
      title="Staff"
      subtitle={`${staff.length} reception staff accounts`}
      onRefresh={load}
    >
      <div className="md:hidden">
        <h2 className="font-display text-xl font-bold text-text-primary">Staff</h2>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {[0, 1, 2, 3].map(i => <SkeletonCard key={i} />)}
        </div>
      ) : staff.length === 0 ? (
        <div className="glass p-6">
          <EmptyState icon={UserCog} title="No staff accounts" />
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {staff.map(s => {
            const locked = s.creditLockedUntil && new Date(s.creditLockedUntil) > new Date();
            return (
              <div key={s.id} className="glass glass-hover p-5 flex flex-col justify-between gap-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div
                      className="w-11 h-11 rounded-full flex items-center justify-center font-bold text-white flex-shrink-0"
                      style={{ background: "linear-gradient(135deg,#0F7B4F,#16A06A)" }}
                    >
                      {s.name.split(" ").map(w => w[0]).slice(0, 2).join("")}
                    </div>
                    <div>
                      <h3 className="font-semibold text-text-primary">{s.name}</h3>
                      <p className="text-xs text-text-muted">{s.email} · {s.phone ?? "No phone"}</p>
                      <p className="text-xs text-text-muted">{s.role === "KITCHEN" ? "Kitchen" : "Staff"} · {s.branchId === "branch-mira-road" ? "The Ace Lounge, Mira Road" : "The Ace Lounge, Bhayandar"}</p>
                    </div>
                  </div>
                  {locked && (
                    <span className="badge-TIME_OVER text-[11px] px-2.5 py-0.5 rounded-full inline-flex items-center gap-1">
                      <Lock size={11} /> Locked
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-3 text-xs">
                  <div className="rounded-xl bg-black/25 px-3 py-2 border border-white/[0.06]">
                    <div className="text-text-muted">Sessions Run</div>
                    <div className="text-base font-bold tabular-nums text-text-primary">{s._count.staffTableSessions}</div>
                  </div>
                  <div className="rounded-xl bg-black/25 px-3 py-2 border border-white/[0.06]">
                    <div className="text-text-muted">Credit Entries</div>
                    <div className="text-base font-bold tabular-nums text-text-primary">{s._count.creditEntriesIssued}</div>
                  </div>
                </div>

                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={async () => {
                      const res = await fetch(`/api/admin/staff/${s.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ disabled: !s.disabledAt }) });
                      if (res.ok) { toast(s.disabledAt ? "Staff account enabled" : "Staff account disabled"); load(); } else toast("Failed to update staff", "error");
                    }}
                    className="btn-secondary flex-1 py-2 rounded-xl text-xs font-medium min-h-[38px]"
                  >
                    {s.disabledAt ? "Enable" : "Disable"}
                  </button>
                  <button
                    type="button"
                    onClick={() => setResetTarget({ id: s.id, name: s.name, kind: "login" })}
                    className="btn-secondary flex-1 py-2 rounded-xl text-xs font-medium inline-flex items-center justify-center gap-1.5 min-h-[38px]"
                  >
                    <KeyRound size={13} /> Reset Login
                  </button>
                  <button
                    type="button"
                    onClick={() => setResetTarget({ id: s.id, name: s.name, kind: "credit" })}
                    className="btn-secondary flex-1 py-2 rounded-xl text-xs font-medium inline-flex items-center justify-center gap-1.5 min-h-[38px]"
                  >
                    <KeyRound size={13} /> Reset Credit PIN
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {resetTarget && (
        <form onSubmit={handleReset} className="glass p-5 border-l-4 border-l-[#D4AF37] space-y-3">
          <div className="flex items-center justify-between">
            <h4 className="text-sm font-semibold text-text-primary">
              Reset {resetTarget.kind === "credit" ? "Credit Password" : "Login Password"} — {resetTarget.name}
            </h4>
            <button type="button" onClick={() => setResetTarget(null)} className="text-xs text-text-muted hover:text-text-primary min-h-0">Cancel</button>
          </div>
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="flex-1">
              <PasswordInput placeholder="New password (min 6 chars)" value={resetPw} onChange={e => setResetPw(e.target.value)} required />
            </div>
            <button type="submit" className="btn-gold px-5 py-2.5 rounded-xl text-sm">Save Password</button>
          </div>
        </form>
      )}

      <form onSubmit={handleAdd} className="glass p-6 space-y-4">
        <h3 className="font-display text-base font-bold text-text-primary flex items-center gap-2">
          <Plus size={16} className="text-green-400" /> Add New Staff Account
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <input placeholder="Full name" value={name} onChange={e => setName(e.target.value)} required className="felt-input px-3.5 py-2.5 text-sm" />
          <input type="email" placeholder="Email address" value={email} onChange={e => setEmail(e.target.value)} required className="felt-input px-3.5 py-2.5 text-sm" />
          <input placeholder="Phone (optional)" value={phone} onChange={e => setPhone(e.target.value)} className="felt-input px-3.5 py-2.5 text-sm" />
          <select value={role} onChange={e => setRole(e.target.value)} className="felt-input px-3.5 py-2.5 text-sm">
            <option value="STAFF">Staff</option>
            <option value="KITCHEN">Kitchen</option>
          </select>
          <select value={branchId} onChange={e => setBranchId(e.target.value)} className="felt-input px-3.5 py-2.5 text-sm">
            {branches.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}
          </select>
          <input type="number" min="0" placeholder="Monthly base salary (paise)" value={baseSalaryPaise} onChange={e => setBaseSalaryPaise(e.target.value)} className="felt-input px-3.5 py-2.5 text-sm" />
          <PasswordInput placeholder="Optional attendance PIN (4+ chars)" value={pin} onChange={e => setPin(e.target.value)} noCreditAutofill />
          <PasswordInput placeholder="Login password" value={password} onChange={e => setPassword(e.target.value)} required />
          <PasswordInput placeholder="Credit password" value={creditPassword} onChange={e => setCreditPassword(e.target.value)} noCreditAutofill required />
          <button type="submit" className="btn-primary px-5 py-2.5 rounded-xl text-sm font-semibold">Create Account</button>
        </div>
      </form>
    </AdminShell>
  );
}
