"use client";

import { useState, useRef } from "react";
import Image from "next/image";
import PasswordInput from "@/components/ui/PasswordInput";
import MiniTableHeader from "@/components/ui/MiniTableHeader";
import { AlertCircle, Loader2 } from "lucide-react";
import { useLanguage } from "@/components/operations/LanguageProvider";

export default function LoginPage() {
  const { t } = useLanguage();
  const [email, setEmail]     = useState("");
  const [password, setPassword] = useState("");
  const [error, setError]     = useState("");
  const [loading, setLoading] = useState(false);
  const submittingRef         = useRef(false); // guard against double-submit

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();

    // Ignore concurrent submits (e.g. fast double-click)
    if (submittingRef.current) return;
    submittingRef.current = true;

    setError("");
    setLoading(true);

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 15_000);

    try {
      const res = await fetch("/api/auth/login", {
        method:  "POST",
        headers: { "Content-Type": "application/json" },
        body:    JSON.stringify({ email, password }),
        signal:  controller.signal,
      });
      clearTimeout(timeout);

      const data = await res.json();

      if (!res.ok) {
        setError(data.error ?? t("loginFailed"));
        return;
      }

      // Hard navigation — guarantees the session cookie set in the login response
      // is committed by the browser BEFORE the destination page loads.
      // router.push() (soft nav) can race against the cookie being available,
      // causing the server component to see no session and redirect back to /login.
      window.location.assign(data.redirectTo ?? "/");

    } catch (err: unknown) {
      clearTimeout(timeout);
      if (err instanceof Error && err.name === "AbortError") {
        setError("Sign-in is taking longer than expected. Please try again.");
      } else {
        setError(t("networkError"));
      }
    } finally {
      // Only re-enable if we didn't navigate away
      setLoading(false);
      submittingRef.current = false;
    }
  }

  return (
    <div className="login-page min-h-screen flex items-center justify-center p-4 sm:p-8">
      <div className="w-full max-w-4xl grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">

        {/* Brand showcase */}
        <div className="hidden lg:flex lg:col-span-6 flex-col justify-center glass p-10 animate-fade-in-up">
          <MiniTableHeader status="RUNNING" tableNumber={1} />
          {/* Logo */}
          <div className="mt-6 mb-4 flex justify-center">
            <Image
              src="/brand/logo-full.png"
              alt="The Ace Lounge"
              width={260}
              height={130}
              priority
              className="object-contain"
              onError={e => { (e.target as HTMLImageElement).style.display = "none"; }}
            />
          </div>
          <p className="text-sm text-text-secondary leading-relaxed mb-6 text-center">
            Precision table timing, happy-hour billing, member perks, and khata credit — crafted on baize green.
          </p>
          <div className="flex flex-wrap gap-2 justify-center">
            {["Live Timing", "Smart Billing", "Credit Control", "Member Perks"].map(f => (
              <span key={f} className="text-xs text-green-300 border border-green-700/40 bg-green-900/30 rounded-full px-3 py-1">
                {f}
              </span>
            ))}
          </div>
        </div>

        {/* Form card */}
        <div className="lg:col-span-6 w-full max-w-md mx-auto">
          <div className="glass p-7 sm:p-8 animate-fade-in-up">

            {/* Mobile logo */}
            <div className="flex justify-center mb-5 lg:hidden">
              <Image
                src="/brand/logo-full.png"
                alt="The Ace Lounge"
                width={220}
                height={110}
                priority
                className="object-contain"
                onError={e => {
                  const el = e.target as HTMLImageElement;
                  el.style.display = "none";
                  // Show fallback text
                  const fb = el.nextElementSibling as HTMLElement | null;
                  if (fb) fb.style.display = "flex";
                }}
              />
              {/* Fallback if logo file not yet placed */}
              <div
                className="items-center gap-3 hidden"
                aria-hidden="true"
              >
                <div
                  className="w-10 h-10 rounded-xl flex items-center justify-center"
                  style={{ background: "linear-gradient(135deg,#0F7B4F,#16A06A)" }}
                >
                  <span className="text-lg">🎱</span>
                </div>
                <div>
                  <p className="font-display text-xl font-bold text-text-primary">The Ace Lounge</p>
                  <p className="text-xs text-gold-300/80 uppercase tracking-wider">Snooker Club</p>
                </div>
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
                  disabled={loading}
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
                disabled={loading}
                placeholder="••••••••"
                autoComplete="current-password"
              />

              <button
                type="submit"
                disabled={loading}
                aria-busy={loading}
                className="btn-primary w-full py-3.5 rounded-xl font-semibold text-sm min-h-[50px] disabled:opacity-60 flex items-center justify-center gap-2"
              >
                {loading ? (
                  <>
                    <Loader2 size={16} className="animate-spin" aria-hidden="true" />
                    {t("signingIn")}
                  </>
                ) : t("signIn")}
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
