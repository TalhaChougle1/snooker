/**
 * AceLogo — inline SVG recreation of the TAL / The Ace Lounge logo.
 * Zero network requests, no file dependency, renders immediately.
 *
 * Props:
 *   variant:
 *     "full"   – monogram + "THE ACE LOUNGE" + "SNOOKER CLUB"  (default)
 *     "mark"   – monogram only (TAL + player) — for sidebar / icons
 *     "wordmark" – text only ("THE ACE LOUNGE")
 *   width   – rendered width in px (height scales proportionally)
 *   className
 */

type Variant = "full" | "mark" | "wordmark";

type Props = {
  variant?: Variant;
  width?: number;
  className?: string;
  style?: React.CSSProperties;
};

export default function AceLogo({ variant = "full", width = 220, className, style }: Props) {
  if (variant === "wordmark") {
    return (
      <svg
        viewBox="0 0 400 60"
        width={width}
        height={Math.round(width * (60 / 400))}
        aria-label="The Ace Lounge"
        role="img"
        className={className}
        style={style}
      >
        <text
          x="200" y="46"
          textAnchor="middle"
          fontFamily="'Playfair Display', Georgia, serif"
          fontWeight="700"
          fontSize="44"
          fill="#FFFFFF"
          letterSpacing="6"
        >
          THE ACE LOUNGE
        </text>
      </svg>
    );
  }

  if (variant === "mark") {
    // Square mark — just the TAL monogram
    return (
      <svg
        viewBox="0 0 200 200"
        width={width}
        height={width}
        aria-label="The Ace Lounge"
        role="img"
        className={className}
        style={style}
      >
        <TalMonogram scale={0.9} offsetX={10} offsetY={15} />
      </svg>
    );
  }

  // "full" — monogram + text rows
  const aspect = 440 / 600;
  return (
    <svg
      viewBox="0 0 440 600"
      width={width}
      height={Math.round(width / aspect)}
      aria-label="The Ace Lounge — Snooker Club"
      role="img"
      className={className}
      style={style}
    >
      {/* Monogram centred in top 70% */}
      <TalMonogram scale={1} offsetX={0} offsetY={0} />

      {/* THE ACE LOUNGE */}
      <text
        x="220" y="460"
        textAnchor="middle"
        fontFamily="'Playfair Display', Georgia, serif"
        fontWeight="700"
        fontSize="38"
        fill="#FFFFFF"
        letterSpacing="4"
      >
        THE ACE LOUNGE
      </text>

      {/* Gold dotted rule */}
      <line x1="30" y1="490" x2="410" y2="490" stroke="#FFC72C" strokeWidth="1.5" strokeDasharray="4 5" />

      {/* SNOOKER CLUB */}
      <text
        x="220" y="550"
        textAnchor="middle"
        fontFamily="'Playfair Display', Georgia, serif"
        fontWeight="800"
        fontSize="46"
        fill="#FFC72C"
        letterSpacing="6"
      >
        SNOOKER CLUB
      </text>

      {/* Gold dotted rule */}
      <line x1="30" y1="568" x2="410" y2="568" stroke="#FFC72C" strokeWidth="1.5" strokeDasharray="4 5" />
    </svg>
  );
}

/** The TAL monogram — T (green table), A (cream triangle), L (walnut) + player silhouette + cue */
function TalMonogram({ scale = 1, offsetX = 0, offsetY = 0 }: { scale?: number; offsetX?: number; offsetY?: number }) {
  const s = scale;
  const ox = offsetX;
  const oy = offsetY;

  return (
    <g transform={`translate(${ox}, ${oy}) scale(${s})`}>

      {/* ── T — green snooker table letter ────────────────────── */}
      {/* Top crossbar */}
      <rect x="20" y="80" width="130" height="34" rx="4" fill="#2E7D32" />
      {/* Vertical stem */}
      <rect x="62" y="80" width="44" height="230" rx="4" fill="#2E7D32" />
      {/* Baize green fill on crossbar (lighter felt) */}
      <rect x="22" y="82" width="126" height="30" rx="3" fill="#388E3C" opacity="0.5" />

      {/* Red balls rack triangle on T crossbar */}
      {/* Row 1 */}
      <circle cx="100" cy="97" r="6" fill="#C62828" />
      {/* Row 2 */}
      <circle cx="91" cy="109" r="6" fill="#C62828" />
      <circle cx="109" cy="109" r="6" fill="#C62828" />
      {/* Row 3 */}
      <circle cx="82" cy="121" r="5" fill="#C62828" />
      <circle cx="100" cy="121" r="5" fill="#C62828" />
      <circle cx="118" cy="121" r="5" fill="#C62828" />

      {/* Blue ball on T stem */}
      <circle cx="84" cy="175" r="8" fill="#1565C0" />

      {/* ── A — cream triangle letter ────────────────────────── */}
      {/* Triangle outline */}
      <path
        d="M 190 300 L 265 80 L 340 300 Z"
        fill="none"
        stroke="#F5F0D8"
        strokeWidth="22"
        strokeLinejoin="round"
        strokeLinecap="round"
      />
      {/* Inner hollow */}
      <path
        d="M 207 285 L 265 115 L 323 285 Z"
        fill="none"
        stroke="#0D1B12"
        strokeWidth="8"
      />
      {/* Pink ball at apex */}
      <circle cx="265" cy="72" r="11" fill="#E91E8C" />

      {/* ── L — walnut wood letter ───────────────────────────── */}
      {/* Vertical */}
      <rect x="350" y="80" width="38" height="220" rx="5" fill="#5D4037" />
      {/* Horizontal foot */}
      <rect x="350" y="280" width="80" height="38" rx="5" fill="#5D4037" />
      {/* Wood grain highlight */}
      <rect x="352" y="82" width="8" height="216" rx="3" fill="#795548" opacity="0.6" />
      <rect x="352" y="282" width="76" height="8" rx="3" fill="#795548" opacity="0.6" />

      {/* ── Cue — diagonal across bottom ──────────────────────── */}
      {/* Shaft (white/ivory) */}
      <line x1="30" y1="338" x2="390" y2="315" stroke="#F5F0D8" strokeWidth="5" strokeLinecap="round" />
      {/* Butt (brown) */}
      <line x1="30" y1="338" x2="130" y2="333" stroke="#8D6E63" strokeWidth="8" strokeLinecap="round" />
      {/* Tip */}
      <circle cx="390" cy="315" r="4" fill="#A5D6A7" />

      {/* ── Player silhouette — white, top-right ──────────────── */}
      {/* Body leaning forward */}
      <g fill="#FFFFFF">
        {/* Head */}
        <circle cx="390" cy="88" r="16" />
        {/* Torso leaning */}
        <path d="M 390 104 Q 370 150 345 180 L 360 185 Q 382 158 400 115 Z" />
        {/* Right arm extended holding cue */}
        <path d="M 390 115 L 310 160 L 315 170 L 395 128 Z" />
        {/* Left arm back */}
        <path d="M 385 118 L 415 135 L 418 128 L 388 112 Z" />
        {/* Legs */}
        <path d="M 345 180 L 330 240 L 345 242 L 358 190 Z" />
        <path d="M 358 185 L 365 245 L 378 243 L 370 185 Z" />
        {/* Feet */}
        <ellipse cx="335" cy="242" rx="14" ry="6" />
        <ellipse cx="372" cy="244" rx="14" ry="6" />
      </g>

    </g>
  );
}
