"use client";

import { useEffect, useState } from "react";
import {
  Save, RotateCcw, IndianRupee, Clock, CreditCard, Crown, Users, Layers,
  Plus, KeyRound, Wrench, CheckCircle2, Settings
} from "lucide-react";
import AdminShell from "@/components/admin/AdminShell";
import PasswordInput from "@/components/ui/PasswordInput";
import StatusBadge from "@/components/ui/StatusBadge";
import { Skeleton } from "@/components/ui/Skeleton";
import { useToast } from "@/components/ui/Toast";

type TabId = "rates" | "timing" | "credit" | "memberships" | "staff" | "tables" | "club";

type RateForm = Record<string, string>;

type MembershipConfigRow = {
  tier: string;
  monthlyFeePaise: number;
  tableDiscountPct: number;
  bookingWindowDays: number;
  priorityPeak: boolean;
  freePlayMinutes: number;
  guestPasses: number;
  advancePct: number;
  freeLateCancel: number;
  loyaltyMultiplierX10: number;
};

type StaffRow = {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  wrongCreditAttempts: number;
  creditLockedUntil: string | null;
  _count: { staffTableSessions: number; creditEntriesIssued: number };
};

type TableRow = {
  id: string;
  number: number;
  name: string;
  status: string;
};

const DEFAULT_RATE_FORM: RateForm = {
  frameRateSingles: "80.00",
  frameRateDoubles: "120.00",
  happyFrameSingles: "60.00",
  happyFrameDoubles: "90.00",
  minuteRateSingles: "2.00",
  minuteRateDoubles: "3.00",
  happyMinuteSingles: "1.50",
  happyMinuteDoubles: "2.25",
  hourRateSingles: "100.00",
  hourRateDoubles: "150.00",
  happyHourSingles: "75.00",
  happyHourDoubles: "112.50",
  frameDurationMinutes: "35",
  happyStartHour: "10",
  happyStartMinute: "0",
  happyEndHour: "16",
  happyEndMinute: "0",
  gracePeriodMinutes: "2",
  creditLimitPaise: "2000.00",
  defaultAdvancePct: "50",
};

function formatINR(paise: number) { return (paise / 100).toFixed(2); }
function toP(val: string) { return Math.round((parseFloat(val) || 0) * 100); }

function UnitField({
  label, name, form, onChange, prefix, suffix, hint,
}: {
  label: string;
  name: string;
  form: RateForm;
  onChange: (n: string, v: string) => void;
  prefix?: string;
  suffix?: string;
  hint?: string;
}) {
  return (
    <div>
      <label htmlFor={name} className="block text-xs font-medium text-text-secondary mb-1.5">{label}</label>
      <div className="relative flex items-center">
        {prefix && (
          <span className="absolute left-3.5 text-sm font-semibold text-gold-300 pointer-events-none">{prefix}</span>
        )}
        <input
          id={name}
          value={form[name] ?? ""}
          onChange={e => onChange(name, e.target.value)}
          className={`w-full felt-input py-2.5 text-sm tabular-nums ${prefix ? "pl-8" : "pl-3.5"} ${suffix ? "pr-12" : "pr-3.5"}`}
        />
        {suffix && (
          <span className="absolute right-3.5 text-xs text-text-muted pointer-events-none">{suffix}</span>
        )}
      </div>
      {hint && <p className="text-[11px] text-text-muted mt-1">{hint}</p>}
    </div>
  );
}

export default function SettingsView({ adminName = "Admin" }: { adminName?: string }) {
  const { toast } = useToast();
  const [tab, setTab] = useState<TabId>("rates");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState<RateForm>(DEFAULT_RATE_FORM);
  const [initialForm, setInitialForm] = useState<RateForm>(DEFAULT_RATE_FORM);

  const [memberships, setMemberships] = useState<MembershipConfigRow[]>([]);
  const [staff, setStaff] = useState<StaffRow[]>([]);
  const [tables, setTables] = useState<TableRow[]>([]);
  const [club, setClub] = useState({
    name: "The Ace Lounge",
    address: "",
    phone: "",
    gstin: "",
    logoPath: "",
    brandAccent: "#16A06A",
    invoiceFooter: "",
    gstTablePct: 18,
    gstFoodPct: 5,
    taxMode: "TAX_EXCLUSIVE",
  });

  // New staff modal/form
  const [newName, setNewName] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const [newPhone, setNewPhone] = useState("");
  const [newPw, setNewPw] = useState("");
  const [newCreditPw, setNewCreditPw] = useState("");
  const [resetTarget, setResetTarget] = useState<{ id: string; name: string; kind: "login" | "credit" } | null>(null);
  const [resetPw, setResetPw] = useState("");

  async function loadAll() {
    setLoading(true);
    const [ratesRes, memRes, staffRes, tablesRes, clubRes] = await Promise.all([
      fetch("/api/admin/rates").then(r => r.ok ? r.json() : null),
      fetch("/api/memberships/config").then(r => r.ok ? r.json() : []),
      fetch("/api/admin/staff").then(r => r.ok ? r.json() : []),
      fetch("/api/tables").then(r => r.ok ? r.json() : []),
      fetch("/api/admin/club").then(r => r.ok ? r.json() : null),
    ]);

    if (ratesRes) {
      const loaded: RateForm = {
        frameRateSingles: formatINR(ratesRes.frameRateSingles),
        frameRateDoubles: formatINR(ratesRes.frameRateDoubles),
        happyFrameSingles: formatINR(ratesRes.happyFrameSingles),
        happyFrameDoubles: formatINR(ratesRes.happyFrameDoubles),
        minuteRateSingles: formatINR(ratesRes.minuteRateSingles),
        minuteRateDoubles: formatINR(ratesRes.minuteRateDoubles),
        happyMinuteSingles: formatINR(ratesRes.happyMinuteSingles),
        happyMinuteDoubles: formatINR(ratesRes.happyMinuteDoubles),
        hourRateSingles: formatINR(ratesRes.hourRateSingles),
        hourRateDoubles: formatINR(ratesRes.hourRateDoubles),
        happyHourSingles: formatINR(ratesRes.happyHourSingles),
        happyHourDoubles: formatINR(ratesRes.happyHourDoubles),
        frameDurationMinutes: String(ratesRes.frameDurationMinutes),
        happyStartHour: String(ratesRes.happyStartHour),
        happyStartMinute: String(ratesRes.happyStartMinute),
        happyEndHour: String(ratesRes.happyEndHour),
        happyEndMinute: String(ratesRes.happyEndMinute),
        gracePeriodMinutes: String(ratesRes.gracePeriodMinutes),
        creditLimitPaise: formatINR(ratesRes.creditLimitPaise),
        defaultAdvancePct: String(ratesRes.defaultAdvancePct),
      };
      setForm(loaded);
      setInitialForm(loaded);
    }
    if (Array.isArray(memRes)) setMemberships(memRes);
    if (Array.isArray(staffRes)) setStaff(staffRes);
    if (Array.isArray(tablesRes)) setTables(tablesRes);
    if (clubRes) setClub(c => ({ ...c, ...clubRes }));
    setLoading(false);
  }

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    loadAll();
  }, []);

  const hasUnsaved = JSON.stringify(form) !== JSON.stringify(initialForm);
  const setField = (name: string, value: string) => setForm(f => ({ ...f, [name]: value }));

  async function handleSaveRates() {
    setSaving(true);
    const payload = {
      frameRateSingles: toP(form.frameRateSingles),
      frameRateDoubles: toP(form.frameRateDoubles),
      happyFrameSingles: toP(form.happyFrameSingles),
      happyFrameDoubles: toP(form.happyFrameDoubles),
      minuteRateSingles: toP(form.minuteRateSingles),
      minuteRateDoubles: toP(form.minuteRateDoubles),
      happyMinuteSingles: toP(form.happyMinuteSingles),
      happyMinuteDoubles: toP(form.happyMinuteDoubles),
      hourRateSingles: toP(form.hourRateSingles),
      hourRateDoubles: toP(form.hourRateDoubles),
      happyHourSingles: toP(form.happyHourSingles),
      happyHourDoubles: toP(form.happyHourDoubles),
      frameDurationMinutes: parseInt(form.frameDurationMinutes, 10),
      happyStartHour: parseInt(form.happyStartHour, 10),
      happyStartMinute: parseInt(form.happyStartMinute, 10),
      happyEndHour: parseInt(form.happyEndHour, 10),
      happyEndMinute: parseInt(form.happyEndMinute, 10),
      gracePeriodMinutes: parseInt(form.gracePeriodMinutes, 10),
      creditLimitPaise: toP(form.creditLimitPaise),
      defaultAdvancePct: parseInt(form.defaultAdvancePct, 10),
    };
    const res = await fetch("/api/admin/rates", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    setSaving(false);
    if (res.ok) {
      setInitialForm(form);
      toast("Settings saved — applies to new sessions");
    } else {
      const d = await res.json().catch(() => ({}));
      toast(d.error ? "Check numeric values and try again" : "Failed to save settings", "error");
    }
  }

  function handleResetDefaults() {
    setForm(DEFAULT_RATE_FORM);
    toast("Form reset to recommended defaults — click Save to apply", "info");
  }

  async function saveMembershipTier(row: MembershipConfigRow) {
    const res = await fetch("/api/memberships/config", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(row),
    });
    if (res.ok) toast(`${row.tier} tier configuration saved`);
    else toast("Failed to update membership tier", "error");
  }

  async function handleAddStaff(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/admin/staff", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: newName,
        email: newEmail,
        phone: newPhone || undefined,
        password: newPw,
        creditPassword: newCreditPw,
      }),
    });
    const d = await res.json().catch(() => ({}));
    if (res.ok) {
      toast(`Added staff member ${d.name}`);
      setNewName(""); setNewEmail(""); setNewPhone(""); setNewPw(""); setNewCreditPw("");
      loadAll();
    } else {
      toast(d.error ?? "Failed to add staff", "error");
    }
  }

  async function handleResetPassword(e: React.FormEvent) {
    e.preventDefault();
    if (!resetTarget) return;
    const res = await fetch(`/api/admin/staff/${resetTarget.id}/reset-password`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ newPassword: resetPw, kind: resetTarget.kind }),
    });
    if (res.ok) {
      toast(`${resetTarget.kind === "credit" ? "Credit" : "Login"} password updated for ${resetTarget.name}`);
      setResetTarget(null);
      setResetPw("");
      loadAll();
    } else {
      const d = await res.json().catch(() => ({}));
      toast(d.error ?? "Reset failed", "error");
    }
  }

  async function saveClub() {
    const res = await fetch("/api/admin/club", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(club),
    });
    if (res.ok) toast("Club settings saved");
    else toast("Check club settings and try again", "error");
  }

  async function toggleTableMaintenance(t: TableRow) {
    const next = t.status === "MAINTENANCE" ? "FREE" : "MAINTENANCE";
    const res = await fetch(`/api/tables/${t.id}/status`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: next }),
    });
    if (res.ok) {
      toast(`${t.name} marked ${next === "MAINTENANCE" ? "under maintenance" : "available"}`);
      loadAll();
    } else {
      const d = await res.json().catch(() => ({}));
      toast(d.error ?? "Cannot update table status while session is active", "error");
    }
  }

  const TABS: { id: TabId; label: string; icon: React.ElementType }[] = [
    { id: "club",        label: "Club",             icon: Settings },
    { id: "rates",       label: "Rates",            icon: IndianRupee },
    { id: "timing",      label: "Timing",           icon: Clock },
    { id: "credit",      label: "Credit & Booking", icon: CreditCard },
    { id: "memberships", label: "Memberships",      icon: Crown },
    { id: "staff",       label: "Staff",            icon: Users },
    { id: "tables",      label: "Tables",           icon: Layers },
  ];

  const singlesFrame = parseFloat(form.frameRateSingles) || 0;
  const happySinglesFrame = parseFloat(form.happyFrameSingles) || 0;
  const singlesHour = parseFloat(form.hourRateSingles) || 0;
  const happySinglesHour = parseFloat(form.happyHourSingles) || 0;
  const happySavingPct = singlesHour > 0 ? Math.round(((singlesHour - happySinglesHour) / singlesHour) * 100) : 0;
  const happyStartTime = `${form.happyStartHour.padStart(2, "0")}:${form.happyStartMinute.padStart(2, "0")}`;
  const happyEndTime = `${form.happyEndHour.padStart(2, "0")}:${form.happyEndMinute.padStart(2, "0")}`;

  return (
    <AdminShell
      adminName={adminName}
      title="Settings"
      subtitle="Rates, timing windows, credit limits, memberships, staff, and tables"
      onRefresh={loadAll}
    >
      {/* Mobile title */}
      <div className="md:hidden glass p-4">
        <h2 className="font-display text-xl font-bold text-text-primary">Settings</h2>
        <p className="text-xs text-text-muted mt-0.5">Lounge configuration & team</p>
      </div>

      {/* Tab Bar */}
      <div className="glass p-1.5 flex gap-1 overflow-x-auto" role="tablist" aria-label="Settings sections">
        {TABS.map(({ id, label, icon: Icon }) => {
          const active = tab === id;
          return (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setTab(id)}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold whitespace-nowrap transition min-h-[44px] ${
                active
                  ? "btn-primary"
                  : "text-text-secondary hover:text-text-primary hover:bg-white/[0.04]"
              }`}
            >
              <Icon size={15} />
              {label}
            </button>
          );
        })}
      </div>

      {loading ? (
        <div className="space-y-4">
          <Skeleton className="h-40 w-full" />
          <Skeleton className="h-40 w-full" />
        </div>
      ) : (
        <div className="space-y-6 pb-24">
          {tab === "club" && (
            <section className="glass p-5 sm:p-6 space-y-5" aria-label="Club profile">
              <h2 className="font-display text-xl font-bold text-text-primary">Club</h2>
              <div className="grid md:grid-cols-2 gap-4">
                {[
                  ["name", "Club name"],
                  ["address", "Address"],
                  ["phone", "Phone"],
                  ["gstin", "GSTIN"],
                  ["logoPath", "Logo path (PNG/JPG/WebP)"],
                  ["brandAccent", "Brand accent"],
                  ["invoiceFooter", "Invoice footer"],
                ].map(([key, label]) => (
                  <label key={key} className="block text-sm text-text-secondary">
                    {label}
                    <input
                      className="felt-input w-full mt-1.5 px-3 py-2.5"
                      value={String(club[key as keyof typeof club] ?? "")}
                      onChange={e => setClub(c => ({ ...c, [key]: e.target.value }))}
                    />
                  </label>
                ))}
                <label className="block text-sm text-text-secondary">Table GST %
                  <input type="number" className="felt-input w-full mt-1.5 px-3 py-2.5" value={club.gstTablePct}
                    onChange={e => setClub(c => ({ ...c, gstTablePct: Number(e.target.value) }))} />
                </label>
                <label className="block text-sm text-text-secondary">Food GST %
                  <input type="number" className="felt-input w-full mt-1.5 px-3 py-2.5" value={club.gstFoodPct}
                    onChange={e => setClub(c => ({ ...c, gstFoodPct: Number(e.target.value) }))} />
                </label>
                <label className="block text-sm text-text-secondary">Tax entry
                  <select className="felt-input w-full mt-1.5 px-3 py-2.5" value={club.taxMode}
                    onChange={e => setClub(c => ({ ...c, taxMode: e.target.value }))}>
                    <option value="TAX_INCLUSIVE">Tax inclusive</option>
                    <option value="TAX_EXCLUSIVE">Tax exclusive</option>
                  </select>
                </label>
              </div>
              <button type="button" onClick={saveClub} className="btn-primary px-5 py-2.5 rounded-xl">Save club</button>
            </section>
          )}
          {/* TAB 1: RATES */}
          {tab === "rates" && (
            <section className="space-y-5" aria-label="Rates configuration">
              {/* Live Rate Preview */}
              <div className="glass p-5 border-l-4 border-l-[#D4AF37]">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div>
                    <div className="text-xs uppercase tracking-wider text-gold-300 font-semibold">Live Effective Rate Preview</div>
                    <div className="text-sm text-text-secondary mt-1">
                      Standard 1-frame Singles: <strong className="text-text-primary tabular-nums">₹{singlesFrame.toFixed(0)}</strong> ({form.frameDurationMinutes} min) ·{" "}
                      Happy Hour ({happyStartTime}–{happyEndTime}): <strong className="text-green-300 tabular-nums">₹{happySinglesFrame.toFixed(0)}</strong>
                    </div>
                  </div>
                  <div className="flex gap-3 text-xs tabular-nums">
                    <div className="rounded-xl bg-black/30 px-3.5 py-2 border border-white/[0.08]">
                      <div className="text-text-muted">1 Hr Standard</div>
                      <div className="text-base font-bold text-text-primary">₹{singlesHour.toFixed(0)}</div>
                    </div>
                    <div className="rounded-xl bg-green-900/35 px-3.5 py-2 border border-green-700/40">
                      <div className="text-green-300">Happy Hour ({happySavingPct}% off)</div>
                      <div className="text-base font-bold text-green-300">₹{happySinglesHour.toFixed(0)}</div>
                    </div>
                  </div>
                </div>
              </div>

              <div className="glass p-6 space-y-4">
                <h3 className="font-display text-base font-bold text-text-primary">Per-Frame Rates</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  <UnitField label="Singles Standard" name="frameRateSingles" form={form} onChange={setField} prefix="₹" suffix="/frame" />
                  <UnitField label="Doubles Standard" name="frameRateDoubles" form={form} onChange={setField} prefix="₹" suffix="/frame" />
                  <UnitField label="Singles Happy Hour" name="happyFrameSingles" form={form} onChange={setField} prefix="₹" suffix="/frame" />
                  <UnitField label="Doubles Happy Hour" name="happyFrameDoubles" form={form} onChange={setField} prefix="₹" suffix="/frame" />
                </div>
              </div>

              <div className="glass p-6 space-y-4">
                <h3 className="font-display text-base font-bold text-text-primary">Per-Minute Rates</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  <UnitField label="Singles Standard" name="minuteRateSingles" form={form} onChange={setField} prefix="₹" suffix="/min" />
                  <UnitField label="Doubles Standard" name="minuteRateDoubles" form={form} onChange={setField} prefix="₹" suffix="/min" />
                  <UnitField label="Singles Happy Hour" name="happyMinuteSingles" form={form} onChange={setField} prefix="₹" suffix="/min" />
                  <UnitField label="Doubles Happy Hour" name="happyMinuteDoubles" form={form} onChange={setField} prefix="₹" suffix="/min" />
                </div>
              </div>

              <div className="glass p-6 space-y-4">
                <h3 className="font-display text-base font-bold text-text-primary">Per-Hour Rates</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  <UnitField label="Singles Standard" name="hourRateSingles" form={form} onChange={setField} prefix="₹" suffix="/hr" />
                  <UnitField label="Doubles Standard" name="hourRateDoubles" form={form} onChange={setField} prefix="₹" suffix="/hr" />
                  <UnitField label="Singles Happy Hour" name="happyHourSingles" form={form} onChange={setField} prefix="₹" suffix="/hr" />
                  <UnitField label="Doubles Happy Hour" name="happyHourDoubles" form={form} onChange={setField} prefix="₹" suffix="/hr" />
                </div>
              </div>
            </section>
          )}

          {/* TAB 2: TIMING */}
          {tab === "timing" && (
            <section className="glass p-6 space-y-4" aria-label="Timing configuration">
              <h3 className="font-display text-base font-bold text-text-primary">Session & Happy-Hour Timing (IST)</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <UnitField label="Frame Duration" name="frameDurationMinutes" form={form} onChange={setField} suffix="min" hint="Default: 35 min per frame" />
                <UnitField label="Grace Period" name="gracePeriodMinutes" form={form} onChange={setField} suffix="min" hint="After Time Over before light off" />
                <UnitField label="Happy Hour Start" name="happyStartHour" form={form} onChange={setField} suffix="hr (0–23)" hint="10 = 10:00 AM IST" />
                <UnitField label="Happy Hour Start Minute" name="happyStartMinute" form={form} onChange={setField} suffix="min (0–59)" />
                <UnitField label="Happy Hour End" name="happyEndHour" form={form} onChange={setField} suffix="hr (0–23)" hint="16 = 4:00 PM IST" />
                <UnitField label="Happy Hour End Minute" name="happyEndMinute" form={form} onChange={setField} suffix="min (0–59)" />
              </div>
            </section>
          )}

          {/* TAB 3: CREDIT & BOOKING */}
          {tab === "credit" && (
            <section className="glass p-6 space-y-4" aria-label="Credit and booking configuration">
              <h3 className="font-display text-base font-bold text-text-primary">Credit (Khata) & Booking Rules</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <UnitField label="Max Credit Limit per Customer" name="creditLimitPaise" form={form} onChange={setField} prefix="₹" hint="Default: ₹2,000.00" />
                <UnitField label="Default Booking Advance" name="defaultAdvancePct" form={form} onChange={setField} suffix="%" hint="Non-member advance required" />
              </div>
            </section>
          )}

          {/* TAB 4: MEMBERSHIPS */}
          {tab === "memberships" && (
            <section className="glass p-6 space-y-4" aria-label="Membership tiers">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="font-display text-base font-bold text-text-primary">Membership Tier Perks</h3>
                  <p className="text-xs text-text-muted mt-0.5">Edit monthly fee, discount, booking window, and free play minutes per tier.</p>
                </div>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {memberships.map((m, idx) => (
                  <div key={m.tier} className={`rounded-2xl border p-4 space-y-3 tier-${m.tier}`}>
                    <div className="flex items-center justify-between">
                      <span className="font-display text-base font-bold">{m.tier}</span>
                      <button
                        type="button"
                        onClick={() => saveMembershipTier(m)}
                        className="btn-primary px-3 py-1.5 rounded-xl text-xs font-semibold min-h-[36px]"
                      >
                        Save Tier
                      </button>
                    </div>
                    <div className="grid grid-cols-2 gap-3 text-xs">
                      <label className="block">
                        <span className="text-text-secondary block mb-1">Monthly Fee (₹)</span>
                        <input
                          type="number"
                          value={Math.round(m.monthlyFeePaise / 100)}
                          onChange={e => {
                            const val = Math.max(0, parseInt(e.target.value || "0", 10)) * 100;
                            setMemberships(prev => prev.map((r, i) => i === idx ? { ...r, monthlyFeePaise: val } : r));
                          }}
                          className="w-full felt-input px-3 py-2 text-xs tabular-nums"
                        />
                      </label>
                      <label className="block">
                        <span className="text-text-secondary block mb-1">Table Discount (%)</span>
                        <input
                          type="number"
                          min={0} max={100}
                          value={m.tableDiscountPct}
                          onChange={e => {
                            const val = Math.min(100, Math.max(0, parseInt(e.target.value || "0", 10)));
                            setMemberships(prev => prev.map((r, i) => i === idx ? { ...r, tableDiscountPct: val } : r));
                          }}
                          className="w-full felt-input px-3 py-2 text-xs tabular-nums"
                        />
                      </label>
                      <label className="block">
                        <span className="text-text-secondary block mb-1">Booking Window (days)</span>
                        <input
                          type="number"
                          min={1}
                          value={m.bookingWindowDays}
                          onChange={e => {
                            const val = Math.max(1, parseInt(e.target.value || "1", 10));
                            setMemberships(prev => prev.map((r, i) => i === idx ? { ...r, bookingWindowDays: val } : r));
                          }}
                          className="w-full felt-input px-3 py-2 text-xs tabular-nums"
                        />
                      </label>
                      <label className="block">
                        <span className="text-text-secondary block mb-1">Free Play (min/mo)</span>
                        <input
                          type="number"
                          min={0}
                          value={m.freePlayMinutes}
                          onChange={e => {
                            const val = Math.max(0, parseInt(e.target.value || "0", 10));
                            setMemberships(prev => prev.map((r, i) => i === idx ? { ...r, freePlayMinutes: val } : r));
                          }}
                          className="w-full felt-input px-3 py-2 text-xs tabular-nums"
                        />
                      </label>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* TAB 5: STAFF */}
          {tab === "staff" && (
            <section className="space-y-5" aria-label="Staff management">
              <div className="glass p-6">
                <h3 className="font-display text-base font-bold text-text-primary mb-4">Staff Accounts</h3>
                <div className="space-y-2.5">
                  {staff.map(s => {
                    const locked = s.creditLockedUntil && new Date(s.creditLockedUntil) > new Date();
                    return (
                      <div key={s.id} className="rounded-xl bg-black/25 border border-white/[0.08] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-semibold text-sm text-text-primary">{s.name}</span>
                            {locked && <span className="badge-TIME_OVER text-[10px] px-2 py-0.5 rounded-full">Credit Locked</span>}
                          </div>
                          <div className="text-xs text-text-muted mt-0.5">
                            {s.email} · {s.phone ?? "No phone"} · {s._count.staffTableSessions} sessions · {s._count.creditEntriesIssued} credits
                          </div>
                        </div>
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() => setResetTarget({ id: s.id, name: s.name, kind: "login" })}
                            className="btn-secondary px-3 py-2 rounded-xl text-xs font-medium inline-flex items-center gap-1.5 min-h-[38px]"
                          >
                            <KeyRound size={13} /> Reset Login
                          </button>
                          <button
                            type="button"
                            onClick={() => setResetTarget({ id: s.id, name: s.name, kind: "credit" })}
                            className="btn-secondary px-3 py-2 rounded-xl text-xs font-medium inline-flex items-center gap-1.5 min-h-[38px]"
                          >
                            <KeyRound size={13} /> Reset Credit PIN
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {resetTarget && (
                <form onSubmit={handleResetPassword} className="glass p-5 border-l-4 border-l-[#D4AF37] space-y-3">
                  <div className="flex items-center justify-between">
                    <h4 className="text-sm font-semibold text-text-primary">
                      Reset {resetTarget.kind === "credit" ? "Credit Password" : "Login Password"} for {resetTarget.name}
                    </h4>
                    <button type="button" onClick={() => setResetTarget(null)} className="text-xs text-text-muted hover:text-text-primary min-h-0">Cancel</button>
                  </div>
                  <div className="flex flex-col sm:flex-row gap-3">
                    <div className="flex-1">
                      <PasswordInput
                        placeholder="New password (min 6 chars)"
                        value={resetPw}
                        onChange={e => setResetPw(e.target.value)}
                        required
                      />
                    </div>
                    <button type="submit" className="btn-gold px-5 py-2.5 rounded-xl text-sm">Update Password</button>
                  </div>
                </form>
              )}

              <form onSubmit={handleAddStaff} className="glass p-6 space-y-4">
                <h3 className="font-display text-base font-bold text-text-primary flex items-center gap-2">
                  <Plus size={16} className="text-green-400" /> Add New Staff Member
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  <input placeholder="Full name" value={newName} onChange={e => setNewName(e.target.value)} required className="felt-input px-3.5 py-2.5 text-sm" />
                  <input type="email" placeholder="Email address" value={newEmail} onChange={e => setNewEmail(e.target.value)} required className="felt-input px-3.5 py-2.5 text-sm" />
                  <input placeholder="Phone (optional)" value={newPhone} onChange={e => setNewPhone(e.target.value)} className="felt-input px-3.5 py-2.5 text-sm" />
                  <PasswordInput placeholder="Login password" value={newPw} onChange={e => setNewPw(e.target.value)} required />
                  <PasswordInput placeholder="Credit password" value={newCreditPw} onChange={e => setNewCreditPw(e.target.value)} noCreditAutofill required />
                  <button type="submit" className="btn-primary px-5 py-2.5 rounded-xl text-sm font-semibold">Create Staff Account</button>
                </div>
              </form>
            </section>
          )}

          {/* TAB 6: TABLES */}
          {tab === "tables" && (
            <section className="glass p-6 space-y-4" aria-label="Tables maintenance">
              <h3 className="font-display text-base font-bold text-text-primary">Tables & Maintenance Control</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {tables.map(t => (
                  <div key={t.id} className="rounded-xl bg-black/25 border border-white/[0.08] p-4 flex items-center justify-between gap-3">
                    <div>
                      <div className="font-semibold text-sm text-text-primary">{t.name}</div>
                      <StatusBadge status={t.status} size="xs" className="mt-1" />
                    </div>
                    {["FREE", "MAINTENANCE"].includes(t.status) ? (
                      <button
                        type="button"
                        onClick={() => toggleTableMaintenance(t)}
                        className={`px-3.5 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 min-h-[38px] ${
                          t.status === "MAINTENANCE" ? "btn-primary" : "btn-secondary"
                        }`}
                      >
                        {t.status === "MAINTENANCE" ? <><CheckCircle2 size={14} /> Mark Free</> : <><Wrench size={14} /> Set Maintenance</>}
                      </button>
                    ) : (
                      <span className="text-xs text-text-muted">Active / Reserved</span>
                    )}
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      )}

      {/* Sticky Bottom Save Bar for Rates / Timing / Credit tabs */}
      {!loading && ["rates", "timing", "credit"].includes(tab) && (
        <div className="sticky bottom-4 z-20">
          <div className="glass-dark border border-[rgba(212,175,55,0.28)] rounded-2xl px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 shadow-2xl">
            <div className="flex items-center gap-2.5 text-sm">
              <span
                className={`w-2.5 h-2.5 rounded-full ${hasUnsaved ? "bg-warning-text animate-pulse" : "bg-green-400"}`}
                aria-hidden="true"
              />
              <span className={hasUnsaved ? "text-warning-text font-medium" : "text-text-secondary"}>
                {hasUnsaved ? "Unsaved changes" : "All changes saved"}
              </span>
            </div>

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={handleResetDefaults}
                className="btn-secondary px-4 py-2 rounded-xl text-xs sm:text-sm font-medium inline-flex items-center gap-1.5 min-h-[40px]"
              >
                <RotateCcw size={14} /> Reset to defaults
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={handleSaveRates}
                className="btn-primary px-5 py-2 rounded-xl text-xs sm:text-sm font-semibold inline-flex items-center gap-2 min-h-[40px] disabled:opacity-60"
              >
                <Save size={15} /> {saving ? "Saving…" : "Save changes"}
              </button>
            </div>
          </div>
        </div>
      )}
    </AdminShell>
  );
}
