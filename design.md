# The Ace Lounge visual design

## Direction

Use the supplied pool-hall photograph as the global background, unchanged.
The original file is copied byte-for-byte to
`public/pool-table-background.png`; CSS only scales and positions it to cover
the viewport. A single fixed `PoolBackground` is mounted in the root layout.

The scene's warm, defocused lounge lights, diagonal rail, bright green cloth,
and yellow 9 ball remain visible behind the existing application screens.
Page layout, content, and business rules are unchanged.

## Background and surfaces

- The background is local and makes no external image requests.
- On desktop it is centered with `background-size: cover`; on portrait mobile
  the image position shifts right so the 9 ball stays visible.
- Normal app views use a subtle dark scrim with a clear area around the ball.
  Login, table display, and `/dev/background` show the image without a scrim.
- Glass panels use dark green-black surfaces and a 14px backdrop blur to keep
  foreground text readable over the brighter cloth.

## Typography and accessibility

- Playfair Display for titles and branding; Inter for UI; tabular numerals for
  money and timers.
- The fixed background is decorative, non-interactive, and `aria-hidden`.
- Keep text at WCAG AA contrast using dark glass surfaces and the background
  scrim; preserve visible focus states and reduced-motion behavior.

## Existing layout and data presentation

- Main pages share `PageContainer`: max-width 1360px, centered, 24px desktop /
  16px mobile gutters, and 32px vertical padding.
- Admin content order: greeting, six KPIs, alerts, live tables, revenue and
  utilization, recent activity/dues/bookings, then quick access.
- Revenue uses Indian-number grouping, a date/revenue/session tooltip, and
  7/30 day controls.
- Activity and credit tables expose readable details, exact timestamps,
  filters, and responsive overflow within their own cards.
