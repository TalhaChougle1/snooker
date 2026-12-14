"use client";

import { useEffect, useState } from "react";
import { Bell, RefreshCw } from "lucide-react";
import AdminNav from "@/components/ui/AdminNav";
import PageContainer from "@/components/ui/PageContainer";
import BranchSwitcher from "@/components/operations/BranchSwitcher";
import LanguageToggle from "@/components/operations/LanguageToggle";

function LiveClock() {
  const [t, setT] = useState<Date | null>(null);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setT(new Date());
    const id = setInterval(() => setT(new Date()), 1000);
    return () => clearInterval(id);
  }, []);
  return (
    <span className="tabular-nums text-sm text-text-secondary" suppressHydrationWarning>
      {t ? t.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", second: "2-digit", timeZone: "Asia/Kolkata" }) : "--:--:--"}
    </span>
  );
}

type Props = {
  adminName: string;
  title: string;
  subtitle?: string;
  alertCount?: number;
  onRefresh?: () => void;
  headerActions?: React.ReactNode;
  children: React.ReactNode;
};

export default function AdminShell({
  adminName,
  title,
  subtitle,
  alertCount = 0,
  onRefresh,
  headerActions,
  children,
}: Props) {
  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    window.location.href = "/login";
  }

  return (
    <div className="min-h-screen flex flex-col md:flex-row">
      <AdminNav adminName={adminName} onLogout={handleLogout} />

      <div className="flex-1 flex flex-col min-w-0">
        {/* Desktop Top Bar */}
        <header className="hidden md:flex items-center gap-4 px-8 py-3.5 glass-dark sticky top-0 z-20">
          <div className="flex-1 min-w-0">
            <h1 className="font-display text-xl font-bold text-text-primary truncate">{title}</h1>
            {subtitle && <p className="text-xs text-text-muted truncate">{subtitle}</p>}
          </div>

          {headerActions}
          <div className="hidden lg:flex items-center gap-3">
            <BranchSwitcher />
            <LanguageToggle />
          </div>

          <LiveClock />

          {onRefresh && (
            <button
              type="button"
              onClick={onRefresh}
              className="p-2 rounded-xl transition text-text-muted hover:text-text-primary hover:bg-white/[0.06] min-h-[40px] min-w-[40px] flex items-center justify-center"
              aria-label="Refresh data"
              title="Refresh"
            >
              <RefreshCw size={16} />
            </button>
          )}

          <a
            href="/admin#alerts"
            className="hidden xl:flex relative p-2 rounded-xl transition text-text-muted hover:text-text-primary hover:bg-white/[0.06] min-h-[40px] min-w-[40px] items-center justify-center"
            aria-label="Alerts"
            title="View active alerts"
          >
            <Bell size={16} />
            {alertCount > 0 && (
              <span className="absolute top-1.5 right-1.5 w-2 h-2 bg-danger-border rounded-full" />
            )}
          </a>

          <div className="hidden xl:flex items-center gap-2.5 pl-4 border-l border-[rgba(212,175,55,0.16)]">
            <div
              className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold text-white flex-shrink-0"
              style={{ background: "linear-gradient(135deg,#0F7B4F,#16A06A)" }}
            >
              {adminName.charAt(0).toUpperCase()}
            </div>
            <span className="text-sm text-text-secondary hidden xl:block max-w-[140px] truncate">{adminName}</span>
          </div>
        </header>

        <main className="flex-1 min-w-0">
          <PageContainer className="space-y-8">
            {children}
          </PageContainer>
        </main>
      </div>
    </div>
  );
}
