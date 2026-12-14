type Props = {
  /** 0–100, clamped */
  pct: number;
  size?: number;
  strokeWidth?: number;
  label?: string;
  /** TableStatus string — overrides colour for TIME_OVER / WARNING */
  status?: string;
  animate?: boolean;
};

export default function CircularProgress({
  pct, size = 56, strokeWidth = 4, label, status, animate = true
}: Props) {
  const clamped = Math.min(100, Math.max(0, pct));
  const r = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * r;
  const dash = (clamped / 100) * circumference;

  const color =
    status === "TIME_OVER" ? "#FCA5A5"
    : status === "WARNING" ? "#FDE68A"
    : clamped >= 80        ? "#FDE68A"
    : "#22C77E";

  const trackColor = "rgba(255,255,255,0.10)";

  return (
    <svg
      width={size}
      height={size}
      viewBox={`0 0 ${size} ${size}`}
      aria-label={`${Math.round(clamped)}% time used`}
      role="img"
      className="flex-shrink-0"
    >
      {/* Track */}
      <circle
        cx={size / 2} cy={size / 2} r={r}
        fill="none" stroke={trackColor} strokeWidth={strokeWidth}
      />
      {/* Progress arc — starts at 12 o'clock */}
      <circle
        cx={size / 2} cy={size / 2} r={r}
        fill="none"
        stroke={color}
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeDasharray={`${dash} ${circumference - dash}`}
        strokeDashoffset={circumference / 4}
        style={{
          transition: animate ? "stroke-dasharray 0.6s ease, stroke 0.3s ease" : "none",
        }}
      />
      {label && (
        <text
          x="50%" y="52%"
          dominantBaseline="middle"
          textAnchor="middle"
          fill={color}
          fontSize={size < 60 ? 11 : size < 100 ? 14 : 20}
          fontFamily="var(--font-inter)"
          fontWeight="700"
          style={{ fontVariantNumeric: "tabular-nums" }}
        >
          {label}
        </text>
      )}
    </svg>
  );
}

/**
 * Compute ring percentage from timer state.
 * - For TIME_OVER: 100 (always full ring, red)
 * - For sessions with a known bookedMs: elapsed / bookedMs × 100, clamped 0–100
 * - For open-ended per-hour/per-minute with no booked duration: elapsed against current 60 min billed window
 */
export function computeRingPct(
  elapsedMs: number,
  bookedMs: number,
  status: string,
  billingMode?: string
): number {
  if (status === "TIME_OVER") return 100;
  const safeElapsed = Math.max(0, elapsedMs);
  if (bookedMs > 0) {
    return Math.min(100, Math.max(0, Math.round((safeElapsed / bookedMs) * 100)));
  }
  const windowMs = 60 * 60 * 1000;
  void billingMode;
  return Math.min(100, Math.max(0, Math.round(((safeElapsed % windowMs) / windowMs) * 100)));
}
