"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import PasswordInput from "@/components/ui/PasswordInput";
import MiniTableHeader from "@/components/ui/MiniTableHeader";
import { AlertCircle } from "lucide-react";
import { useLanguage } from "@/components/operations/LanguageProvider";

export default function LoginPage() {
  const router = useRouter();
  const { t } = useLanguage();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? t("loginFailed"));
        return;
      }
      if (data.role === "SUPER_ADMIN") router.push("/admin");
      else if (data.role === "STAFF") router.push("/reception");
      else if (data.role === "KITCHEN") router.push("/kitchen");
      else router.push("/portal");
    } catch {
      setError(t("networkError"));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="login-page min-h-screen flex items-center justify-center p-4 sm:p-8">
      <div className="w-full max-w-4xl grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
        {/* Brand showcase */}
        <div className="hidden lg:flex lg:col-span-6 flex-col justify-center glass p-10 animate-fade-in-up">
          <MiniTableHeader status="RUNNING" tableNumber={1} />
          <div className="mt-4">
            <p className="text-xs uppercase tracking-[0.25em] text-gold-300/80 mb-2">Championship Snooker</p>
            <h1 className="font-display text-4xl xl:text-5xl font-bold text-text-primary mb-3 leading-tight">
              The Ace Lounge
            </h1>
            <p className="text-sm text-text-secondary leading-relaxed mb-6">
              Precision table timing, happy-hour billing, member perks, and khata credit control — crafted on baize green.
            </p>
            <div className="flex flex-wrap gap-2">
              {["Live Table Timing", "Smart Billing", "Credit Control", "Member Benefits"].map(f => (
                <span key={f} className="text-xs text-green-300 border border-green-700/40 bg-green-900/30 rounded-full px-3 py-1">
                  {f}
                </span>
              ))}
            </div>
          </div>
        </div>

        {/* Form card */}
        <div className="lg:col-span-6 w-full max-w-md mx-auto">
          <div className="glass p-7 sm:p-8 animate-fade-in-up">
            <div className="flex items-center gap-3 mb-6 lg:hidden">
              <div
                className="w-10 h-10 rounded-xl flex items-center justify-center"
                style={{ background: "linear-gradient(135deg,#0F7B4F,#16A06A)" }}
              >
                <span className="text-lg" aria-hidden="true">🎱</span>
              </div>
              <div>
                <h1 className="font-display text-2xl font-bold text-text-primary">The Ace Lounge</h1>
                <p className="text-xs text-gold-300/80 uppercase tracking-wider">Snooker Club</p>
              </div>
            </div>

            <div className="mb-6">
              <h2 className="font-display text-2xl font-bold text-text-primary mb-1">{t("welcomeBack")}</h2>
              <p className="text-sm text-text-secondary">{t("signInContinue")}</p>
            </div>

            {error && (
              <div role="alert" className="flex items-center gap-2 bg-danger-bg border border-danger-border text-danger-text rounded-xl px-4 py-3 text-sm mb-5">
                <AlertCircle size={16} className="flex-shrink-0" />
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4" noValidate>
              <div className="space-y-1.5">
                <label htmlFor="email" className="block text-sm font-medium text-text-secondary">
                  {t("emailAddress")}
                </label>
                <input
                  id="email"
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={e => setEmail(e.target.value)}
                  placeholder="staff1@acelounge.com"
                  className="w-full felt-input px-4 py-3 text-sm"
                />
              </div>

              <PasswordInput
                label={t("password")}
                id="login-password"
                value={password}
                onChange={e => setPassword(e.target.value)}
                required
                placeholder="••••••••"
                autoComplete="current-password"
              />

              <button
                type="submit"
                disabled={loading}
                className="btn-primary w-full py-3.5 rounded-xl font-semibold text-sm min-h-[50px] disabled:opacity-60"
              >
                {loading ? t("signingIn") : t("signIn")}
              </button>
            </form>

            <p className="text-xs text-text-muted text-center mt-6">
              The Ace Lounge Management System
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
