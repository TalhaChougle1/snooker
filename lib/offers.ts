export type DiscountCandidate = {
  source: "MEMBERSHIP" | "HAPPY_HOUR" | "OFFER";
  discountPaise: number;
};

export function resolveBestOf(candidates: DiscountCandidate[], subtotalPaise: number) {
  const eligible = candidates
    .filter((candidate) => candidate.discountPaise > 0)
    .map((candidate) => ({ ...candidate, discountPaise: Math.min(candidate.discountPaise, subtotalPaise) }))
    .sort((a, b) => b.discountPaise - a.discountPaise || ["MEMBERSHIP", "HAPPY_HOUR", "OFFER"].indexOf(a.source) - ["MEMBERSHIP", "HAPPY_HOUR", "OFFER"].indexOf(b.source));
  return eligible[0] ?? { source: "NONE" as const, discountPaise: 0 };
}

export function calculatePercentageDiscount(subtotalPaise: number, percentage: number) {
  return Math.floor(subtotalPaise * Math.max(0, percentage) / 100);
}

export function isOfferCurrentlyValid(params: {
  weekdaysJson: string;
  startTime: string | null;
  endTime: string | null;
  validFrom: Date;
  validUntil: Date;
  now?: Date;
}) {
  const now = params.now ?? new Date();
  if (now < params.validFrom || now > params.validUntil) return false;
  let weekdays: number[] = [];
  try { weekdays = JSON.parse(params.weekdaysJson) as number[]; } catch { weekdays = [0, 1, 2, 3, 4, 5, 6]; }
  if (!weekdays.includes(now.getDay())) return false;
  if (!params.startTime || !params.endTime) return true;
  const pad = (value: number) => String(value).padStart(2, "0");
  const current = `${pad(now.getHours())}:${pad(now.getMinutes())}`;
  return current >= params.startTime && current <= params.endTime;
}
