"use client";

import { useEffect, useState } from "react";

type Props = { thresholdMs?: number };

/**
 * Shows a friendly "Waking up the database…" message after a configurable delay.
 * Mount this alongside any slow async operation (e.g. first dashboard fetch).
 */
export default function WakingUp({ thresholdMs = 2000 }: Props) {
  const [show, setShow] = useState(false);

  useEffect(() => {
    const id = setTimeout(() => setShow(true), thresholdMs);
    return () => clearTimeout(id);
  }, [thresholdMs]);

  if (!show) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 glass rounded-2xl px-5 py-3 flex items-center gap-3 shadow-xl animate-fade-in-up"
    >
      <svg className="animate-spin text-green-400 flex-shrink-0" width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
        <circle cx="8" cy="8" r="6" stroke="currentColor" strokeOpacity="0.25" strokeWidth="2" />
        <path d="M8 2a6 6 0 0 1 6 6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      </svg>
      <span className="text-sm text-text-secondary">Waking up the database…</span>
    </div>
  );
}
