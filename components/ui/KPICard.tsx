"use client";

import { useEffect, useState } from "react";
import { TrendingUp, TrendingDown, Minus } from "lucide-react";

type Sparkline = number[];

type Props = {
  label: string;
  value: string;
  numericValue?: number;
  formatValue?: (n: number) => string;
  subtext?: string;
  trend?: { direction: "up" | "down" | "flat"; pct: number };
  sparkline?: Sparkline;
  accent?: "green" | "gold" | "red" | "amber";
  loading?: boolean;
};

function SparklineSVG({ data }: { data: Sparkline }) {
  if (data.length < 2) return null;
  const max = Math.max(...data, 1);
  const min = Math.min(...data);
  const range = max - min || 1;
  const W = 72, H = 26;
  const pts = data.map((v, i) => {
    const x = (i / (data.length - 1)) * W;
    const y = H - ((v - min) / range) * (H - 4) - 2;
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  });
  return (
    <svg width={W} height={H} aria-hidden="true" className="flex-shrink-0">
      <polyline
        points={pts.join(" ")}
        fill="none"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinejoin="round"
        strokeLinecap="round"
        className="text-green-400 opacity-80"
      />
    </svg>
  );
}

export default function KPICard({
  label,
  value,
  numericValue,
  formatValue,
  subtext,
  trend,
  sparkline,
  accent = "green",
  loading,
}: Props) {
  const [displayNum, setDisplayNum] = useState(numericValue ?? 0);

  useEffect(() => {
    if (numericValue === undefined) return;
    if (typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setDisplayNum(numericValue);
      return;
    }
    const start = 0;
    const end = numericValue;
    const duration = 450;
    const startTime = performance.now();
    let raf = 0;
    const step = (now: number) => {
      const t = Math.min(1, (now - startTime) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      setDisplayNum(Math.round(start + (end - start) * eased));
      if (t < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [numericValue]);

  const accentColor =
    accent === "gold"  ? "border-l-[#D4AF37]"
    : accent === "red"   ? "border-l-danger-border"
    : accent === "amber" ? "border-l-warning-border"
    : "border-l-green-500";

  if (loading) {
    return (
      <div className="glass p-5 border-l-4 border-l-green-800/40 animate-pulse min-w-0">
        <div className="h-3 w-20 bg-white/10 rounded mb-3" />
        <div className="h-7 w-16 bg-white/10 rounded" />
      </div>
    );
  }

  const shownValue = numericValue !== undefined && formatValue ? formatValue(displayNum) : value;

  return (
    <div className={`glass glass-hover p-5 border-l-4 ${accentColor} min-w-0`}>
      <div className="flex items-start justify-between gap-2 mb-2 min-w-0">
        <span className="text-xs font-medium text-text-secondary uppercase tracking-wider leading-snug">
          {label}
        </span>
        {sparkline && <SparklineSVG data={sparkline} />}
      </div>
      <div className="flex items-end gap-2 min-w-0">
        <span className="text-2xl font-bold tabular-nums text-text-primary leading-none truncate animate-count-up">
          {shownValue}
        </span>
        {trend && (
          <span
            className={`flex items-center gap-0.5 text-xs font-semibold mb-0.5 flex-shrink-0 ${
              trend.direction === "up" ? "text-green-400"
              : trend.direction === "down" ? "text-danger-text"
              : "text-text-muted"
            }`}
          >
            {trend.direction === "up" ? <TrendingUp size={12} /> : trend.direction === "down" ? <TrendingDown size={12} /> : <Minus size={12} />}
            {trend.pct > 0 ? `${trend.pct}%` : "—"}
          </span>
        )}
      </div>
      {subtext && <p className="text-xs text-text-muted mt-1.5 truncate">{subtext}</p>}
    </div>
  );
}
