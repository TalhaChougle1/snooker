"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import PasswordInput from "@/components/ui/PasswordInput";
import { AlertCircle, ArrowLeft, RefreshCw } from "lucide-react";

export default function StaffSwitchPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSwitch(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/auth/switch-staff", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Switch failed");
        return;
      }
      router.push("/reception");
    } catch {
      setError("Network error");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-6">
      <div className="w-full max-w-sm animate-fade-in-up">
        <a href="/reception" className="btn-secondary inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-medium mb-6 min-h-[38px]">
          <ArrowLeft size={14} /> Back to reception
        </a>

        <div className="glass overflow-hidden">
          <div className="px-7 pt-7 pb-5 border-b border-white/[0.08] glass-dark">
            <div className="w-11 h-11 rounded-xl bg-green-900/60 border border-green-700/50 flex items-center justify-center mb-4">
              <RefreshCw size={20} className="text-green-300" />
            </div>
            <h1 className="font-display text-xl font-bold text-text-primary">Switch Staff</h1>
            <p className="text-xs text-text-secondary mt-1">Enter credentials to take over this terminal</p>
          </div>

          <form onSubmit={handleSwitch} className="p-7 space-y-4" noValidate>
            {error && (
              <div role="alert" className="flex items-center gap-2 bg-danger-bg border border-danger-border text-danger-text rounded-xl px-4 py-3 text-sm">
                <AlertCircle size={15} className="flex-shrink-0" /> {error}
              </div>
            )}

            <div className="space-y-1.5">
              <label htmlFor="sw-email" className="block text-sm font-medium text-text-secondary">Email</label>
              <input
                id="sw-email"
                type="email"
                required
                value={email}
                onChange={e => setEmail(e.target.value)}
                autoComplete="email"
                className="w-full felt-input px-4 py-3 text-sm"
                placeholder="staff2@acelounge.com"
              />
            </div>

            <PasswordInput
              label="Password"
              id="sw-password"
              value={password}
              onChange={e => setPassword(e.target.value)}
              required
              placeholder="••••••••"
            />

            <button
              type="submit"
              disabled={loading}
              className="btn-primary w-full py-3.5 rounded-xl font-semibold text-sm disabled:opacity-50 min-h-[50px]"
            >
              {loading ? "Switching…" : "Switch Staff"}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
