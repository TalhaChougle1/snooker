"use client";

import { useState } from "react";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard, Activity, CreditCard, Settings,
  Tablets, ChevronLeft, ChevronRight, LogOut, Menu, X,
  Users, CalendarDays, Crown, UserCog, Layers, UtensilsCrossed, BadgePercent, Package, CalendarCheck, WalletCards, FileText
} from "lucide-react";
import { cn } from "@/lib/cn";
import BackgroundIntensityControl from "@/components/ui/BackgroundIntensityControl";

const NAV_ITEMS = [
  { href: "/admin",               icon: LayoutDashboard, label: "Dashboard" },
  { href: "/admin/tables",        icon: Layers,          label: "Tables" },
  { href: "/admin/customers",     icon: Users,           label: "Customers" },
  { href: "/admin/bookings",      icon: CalendarDays,    label: "Bookings" },
  { href: "/admin/credit-ledger", icon: CreditCard,      label: "Credit Ledger" },
  { href: "/admin/memberships",   icon: Crown,           label: "Memberships" },
  { href: "/admin/offers",        icon: BadgePercent,    label: "Offers" },
  { href: "/admin/staff",         icon: UserCog,         label: "Staff" },
  { href: "/admin/attendance",    icon: CalendarCheck,   label: "Attendance" },
  { href: "/admin/salary",        icon: WalletCards,     label: "Salary" },
  { href: "/admin/reports",       icon: FileText,        label: "Reports" },
  { href: "/admin/menu",          icon: UtensilsCrossed, label: "Food Menu" },
  { href: "/admin/stock",         icon: Package,         label: "Stock" },
  { href: "/admin/activity",      icon: Activity,        label: "Activity" },
  { href: "/admin/subscription",  icon: CreditCard,      label: "Subscription" },
  { href: "/admin/settings",      icon: Settings,        label: "Settings" },
  { href: "/reception",           icon: Tablets,         label: "Reception" },
];

type Props = { adminName: string; onLogout: () => void };

export default function AdminNav({ adminName, onLogout }: Props) {
  const pathname = usePathname();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  const NavContent = ({ mobile = false }: { mobile?: boolean }) => (
    <nav className="flex flex-col h-full" aria-label="Admin navigation">
      {/* Logo */}
      <div className={cn(
        "flex items-center gap-3 px-4 py-5",
        "border-b border-[rgba(212,175,55,0.16)]",
        collapsed && !mobile ? "justify-center px-2" : ""
      )}>
        {/* Logo mark — 40 px, falls back to green circle+emoji if file not placed yet */}
        <div
          className="w-10 h-10 rounded-lg flex items-center justify-center flex-shrink-0 overflow-hidden"
          style={{ background: "rgba(11,59,44,0.9)", border: "1px solid rgba(212,175,55,0.2)" }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/brand/logo-mark.png"
            alt="The Ace Lounge"
            width={36}
            height={36}
            className="object-contain"
            onError={e => {
              (e.target as HTMLImageElement).style.display = "none";
              const fb = (e.target as HTMLImageElement).nextElementSibling as HTMLElement | null;
              if (fb) fb.removeAttribute("hidden");
            }}
          />
          <span hidden aria-hidden="true">🎱</span>
        </div>
        {(!collapsed || mobile) && (
          <div className="min-w-0">
            <span className="font-display text-lg font-bold text-text-primary tracking-tight block truncate">The Ace Lounge</span>
            <p className="text-[10px] uppercase tracking-widest text-gold-300/80">Super Admin</p>
          </div>
        )}
      </div>

      {/* Nav items */}
      <div className="flex-1 overflow-y-auto overflow-x-visible py-3 px-2 space-y-0.5">
        {NAV_ITEMS.map(({ href, icon: Icon, label }) => {
          const active = pathname === href || (href !== "/admin" && href !== "/reception" && pathname.startsWith(href));
          return (
            <a
              key={href}
              href={href}
              onClick={() => setMobileOpen(false)}
              title={collapsed && !mobile ? label : undefined}
              className={cn(
                "flex items-center gap-3 px-3 py-2.5 rounded-xl transition-all duration-180 group relative min-h-[44px]",
                collapsed && !mobile ? "justify-center px-2" : "",
                active
                  ? "text-green-300"
                  : "text-text-secondary hover:text-text-primary hover:bg-white/[0.04]"
              )}
              style={active ? {
                background: "rgba(15,123,79,0.22)",
                borderLeft: "2px solid #22C77E",
              } : {
                borderLeft: "2px solid transparent",
              }}
              aria-current={active ? "page" : undefined}
            >
              <Icon size={18} className={cn(
                "flex-shrink-0 transition-colors",
                active ? "text-green-400" : "text-text-muted group-hover:text-green-400"
              )} />
              {(!collapsed || mobile) && <span className="text-sm font-medium truncate">{label}</span>}
              {collapsed && !mobile && (
                <span
                  role="tooltip"
                  className="pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity duration-150 absolute left-full ml-3 px-2.5 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap z-50 glass text-text-primary shadow-xl"
                >
                  {label}
                </span>
              )}
            </a>
          );
        })}
      </div>

      {/* Footer */}
      <div className={cn(
        "px-3 py-4 border-t border-[rgba(212,175,55,0.14)]",
        collapsed && !mobile ? "flex flex-col items-center gap-1.5" : ""
      )}>
        {(!collapsed || mobile) && (
          <div className="text-xs px-2 mb-2 truncate text-text-muted">
            {adminName}
          </div>
        )}
        {(!collapsed || mobile) && null /* BackgroundIntensityControl removed */}
        <button
          onClick={onLogout}
          title={collapsed && !mobile ? "Log out" : undefined}
          className={cn(
            "flex items-center gap-3 px-3 py-2.5 w-full rounded-xl text-text-secondary hover:text-danger-text transition duration-180 min-h-[44px] group relative",
            "hover:bg-[rgba(153,27,27,0.22)]",
            collapsed && !mobile ? "justify-center px-2" : ""
          )}
        >
          <LogOut size={16} className="flex-shrink-0" />
          {(!collapsed || mobile) && <span className="text-sm">Log out</span>}
          {collapsed && !mobile && (
            <span
              role="tooltip"
              className="pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity duration-150 absolute left-full ml-3 px-2.5 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap z-50 glass text-text-primary shadow-xl"
            >
              Log out
            </span>
          )}
        </button>
        {!mobile && (
          <button
            onClick={() => setCollapsed(c => !c)}
            title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            className="mt-2 flex items-center justify-center w-8 h-8 mx-auto rounded-lg transition text-text-muted hover:text-text-primary hover:bg-white/[0.06] min-h-0 min-w-0"
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
            {collapsed ? <ChevronRight size={15} /> : <ChevronLeft size={15} />}
          </button>
        )}
      </div>
    </nav>
  );

  return (
    <>
      {/* Desktop sidebar — left padding clears the 10px wood rail + 6px cushion */}
      <aside
        className={cn(
          "hidden md:flex flex-col h-screen sticky top-0 flex-shrink-0 transition-all duration-200 glass-dark border-r border-[rgba(212,175,55,0.14)] md:pl-3",
          collapsed ? "w-20" : "w-60"
        )}
        style={{ zIndex: 30 }}
      >
        <NavContent />
      </aside>

      {/* Mobile top bar */}
      <div className="md:hidden sticky top-0 flex items-center justify-between px-4 py-2.5 glass-dark z-30">
        <div className="flex items-center gap-2.5">
          <span className="text-lg" aria-hidden="true">🎱</span>
          <span className="font-display text-base font-bold text-text-primary">The Ace Lounge</span>
        </div>
        <button
          onClick={() => setMobileOpen(o => !o)}
          aria-label="Toggle navigation"
          className="p-2 rounded-xl hover:bg-white/[0.06] transition text-text-primary min-h-[44px] min-w-[44px] flex items-center justify-center"
        >
          {mobileOpen ? <X size={20} /> : <Menu size={20} />}
        </button>
      </div>

      {/* Mobile drawer */}
      {mobileOpen && (
        <>
          <div className="md:hidden fixed inset-0 bg-black/60 z-40" onClick={() => setMobileOpen(false)} />
          <div className="md:hidden fixed inset-y-0 left-0 w-72 glass-dark border-r border-[rgba(212,175,55,0.18)] z-50 flex flex-col pl-2">
            <NavContent mobile />
          </div>
        </>
      )}
    </>
  );
}
