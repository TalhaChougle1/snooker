type Props = {
  status: string;
  tableNumber: number;
};

const STATUS_GLOW: Record<string, string> = {
  TIME_OVER:   "0 0 22px rgba(220, 38, 38, 0.45)",
  WARNING:     "0 0 20px rgba(217, 119, 6, 0.40)",
  RUNNING:     "0 0 20px rgba(34, 199, 126, 0.35)",
  PAUSED:      "0 0 18px rgba(59, 130, 246, 0.30)",
  RESERVED:    "0 0 18px rgba(168, 85, 247, 0.32)",
  FREE:        "0 4px 12px rgba(0, 0, 0, 0.35)",
  MAINTENANCE: "0 4px 12px rgba(0, 0, 0, 0.35)",
};

/**
 * SVG mini snooker-table header: mahogany wooden rails, green baize cloth,
 * 6 pockets, baulk line & D-arc, and coloured snooker balls with status-coloured glow.
 */
export default function MiniTableHeader({ status, tableNumber }: Props) {
  const glow = STATUS_GLOW[status] ?? STATUS_GLOW.FREE;
  const muted = status === "MAINTENANCE";

  return (
    <div
      className="relative w-full rounded-xl overflow-hidden mb-3"
      style={{ boxShadow: glow, transition: "box-shadow 180ms ease" }}
      aria-hidden="true"
    >
      <svg
        viewBox="0 0 280 76"
        className="w-full h-[64px] block"
        preserveAspectRatio="xMidYMid slice"
      >
        <defs>
          <linearGradient id={`rail-${tableNumber}`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#5C351E" />
            <stop offset="50%" stopColor="#351C0E" />
            <stop offset="100%" stopColor="#4A2A17" />
          </linearGradient>
          <linearGradient id={`cloth-${tableNumber}`} x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor={muted ? "#182620" : "#126E4B"} />
            <stop offset="100%" stopColor={muted ? "#0E1813" : "#0A462F"} />
          </linearGradient>
        </defs>

        {/* Wooden rail outer frame */}
        <rect x="0" y="0" width="280" height="76" rx="10" fill={`url(#rail-${tableNumber})`} />
        {/* Brass inner hairline */}
        <rect x="5" y="5" width="270" height="66" rx="7" fill="none" stroke="#B08D3C" strokeOpacity="0.55" strokeWidth="1" />
        {/* Green cushion & baize cloth */}
        <rect x="8" y="8" width="264" height="60" rx="5" fill={`url(#cloth-${tableNumber})`} />
        <rect x="8" y="8" width="264" height="60" rx="5" fill="none" stroke="#06291B" strokeWidth="3" />

        {/* Baulk line & D arc */}
        <line x1="68" y1="10" x2="68" y2="66" stroke="#ffffff" strokeOpacity="0.22" strokeWidth="1" />
        <path d="M 68 25 A 13 13 0 0 0 68 51" fill="none" stroke="#ffffff" strokeOpacity="0.22" strokeWidth="1" />

        {/* 6 Pockets (4 corners + 2 side centres) */}
        {[
          [11, 11],
          [140, 9],
          [269, 11],
          [11, 65],
          [140, 67],
          [269, 65],
        ].map(([cx, cy], idx) => (
          <g key={idx}>
            <circle cx={cx} cy={cy} r="5.5" fill="#050505" />
            <circle cx={cx} cy={cy} r="5.5" fill="none" stroke="#B08D3C" strokeOpacity="0.45" strokeWidth="0.8" />
          </g>
        ))}

        {/* Snooker balls */}
        {!muted && (
          <>
            {/* Cue ball */}
            <circle cx="52" cy="43" r="3.4" fill="#F8FAFC" />
            {/* Baulk colours: yellow, brown, green */}
            <circle cx="68" cy="51" r="3.3" fill="#FACC15" />
            <circle cx="68" cy="38" r="3.3" fill="#92400E" />
            <circle cx="68" cy="25" r="3.3" fill="#22C55E" />
            {/* Blue */}
            <circle cx="140" cy="38" r="3.4" fill="#3B82F6" />
            {/* Pink */}
            <circle cx="195" cy="38" r="3.4" fill="#F472B6" />
            {/* Red triangle cluster */}
            <circle cx="206" cy="38" r="3.1" fill="#EF4444" />
            <circle cx="212" cy="34.5" r="3.1" fill="#EF4444" />
            <circle cx="212" cy="41.5" r="3.1" fill="#EF4444" />
            <circle cx="218" cy="31" r="3.1" fill="#EF4444" />
            <circle cx="218" cy="38" r="3.1" fill="#EF4444" />
            <circle cx="218" cy="45" r="3.1" fill="#EF4444" />
            {/* Black */}
            <circle cx="242" cy="38" r="3.4" fill="#111827" stroke="#4B5563" strokeWidth="0.6" />
          </>
        )}
      </svg>
    </div>
  );
}
