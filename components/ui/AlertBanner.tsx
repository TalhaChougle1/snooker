"use client";

import { X, ExternalLink, AlertTriangle, Lock, CreditCard, FileEdit, Trash2 } from "lucide-react";

type AlertItem = {
  id: string;
  type: string;
  message: string;
  relatedId?: string;
  createdAt: string;
  acknowledgedAt?: string | null;
};

const ALERT_META: Record<string, { icon: React.ElementType; color: string; borderColor: string; friendly: (a: AlertItem) => string }> = {
  TIME_OVER_UNPAID:       { icon: AlertTriangle, color: "text-danger-text",  borderColor: "border-danger-border",  friendly: a => a.message },
  WRONG_CREDIT_PASSWORD:  { icon: Lock,          color: "text-warning-text", borderColor: "border-warning-border", friendly: a => a.message },
  CREDIT_NEAR_LIMIT:      { icon: CreditCard,    color: "text-warning-text", borderColor: "border-warning-border", friendly: a => a.message },
  MANUAL_BILL_EDIT:       { icon: FileEdit,      color: "text-info-text",    borderColor: "border-info-border",    friendly: a => a.message },
  VOIDED_SESSION:         { icon: Trash2,        color: "text-info-text",    borderColor: "border-info-border",    friendly: a => a.message },
};

function humanizeAlertType(type: string): string {
  return type
    .toLowerCase()
    .split("_")
    .map(word => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

type Props = {
  alerts: AlertItem[];
  onDismiss: (id: string) => void;
  onView?: (alert: AlertItem) => void;
};

export default function AlertBanner({ alerts, onDismiss, onView }: Props) {
  const active = alerts.filter(a => !a.acknowledgedAt);
  if (active.length === 0) return null;

  return (
    <div className="space-y-2 mb-6" role="region" aria-label="Active alerts">
      {active.map(alert => {
        const meta = ALERT_META[alert.type] ?? ALERT_META.TIME_OVER_UNPAID;
        const Icon = meta.icon;
        const text = meta.friendly(alert) || humanizeAlertType(alert.type);
        const time = new Date(alert.createdAt).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" });

        return (
          <div
            key={alert.id}
            className={`flex items-center gap-3 px-4 py-3 rounded-[18px] glass border min-w-0 ${meta.borderColor} animate-fade-in-up`}
            role="alert"
          >
            <Icon size={16} className={`flex-shrink-0 ${meta.color}`} />
            <span className={`flex-1 min-w-0 text-sm break-words ${meta.color}`}>{text}</span>
            <span className="text-xs text-text-muted whitespace-nowrap flex-shrink-0">{time}</span>
            {onView && (
              <button
                onClick={() => onView(alert)}
                className="text-xs text-text-secondary hover:text-text-primary flex items-center gap-1 px-2 py-1 rounded-lg hover:bg-surface-3 transition min-h-0 min-w-0 flex-shrink-0"
              >
                <ExternalLink size={12} /> View
              </button>
            )}
            <button
              onClick={() => onDismiss(alert.id)}
              aria-label="Dismiss alert"
              className="p-1.5 rounded-lg hover:bg-surface-3 transition text-text-muted hover:text-text-primary min-h-0 min-w-0 flex-shrink-0"
            >
              <X size={14} />
            </button>
          </div>
        );
      })}
    </div>
  );
}
