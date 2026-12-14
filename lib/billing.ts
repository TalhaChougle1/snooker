import { BillingMode, GameType, RateSnapshot, TableSession, Membership, MembershipConfig } from "@prisma/client";
import { toZonedTime } from "date-fns-tz";
import { resolveBestOf } from "./offers";

const IST = "Asia/Kolkata";

export type LineItem = {
  description: string;
  periodStart?: Date;
  periodEnd?: Date;
  amountPaise: number;
  isDiscount: boolean;
};

export type BillResult = {
  lineItems: LineItem[];
  subtotalPaise: number;
  discountPaise: number;
  totalPaise: number;
  taxableTablePaise: number;
  cgstPaise: number;
  sgstPaise: number;
  roundOffPaise: number;
  minimumBillApplied: boolean;
};

export type BillingInput = {
  mode: BillingMode;
  gameType: GameType;
  startedAt: Date;
  endedAt: Date;
  pauseIntervals: { start: Date; end: Date }[];
  extensions: { addedMinutes: number; startedAt: Date }[];
  frameCount: number;
  rateSnapshot: RateSnapshot;
  memberDiscountPct: number; // 0–20
  noDiscount: boolean;
  memberFreePlayRemainingMins: number;
  minimumBillPaise?: number;
  gstTablePct?: number;
  happyDiscountPaise?: number;
  offerDiscountPaise?: number;
  offerName?: string;
};

type Interval = { start: Date; end: Date };

function happyBoundaries(date: Date, snap: RateSnapshot): { start: Date; end: Date } {
  const ist = toZonedTime(date, IST);
  const y = ist.getFullYear(), m = ist.getMonth(), d = ist.getDate();
  // Construct happy hour start/end in IST then convert to UTC
  const happyStart = new Date(
    Date.UTC(y, m, d, snap.happyStartHour - 5, (snap.happyStartMinute + 60 - 30) % 60)
    // IST is UTC+5:30, so subtract 5h30m
  );
  // Simpler: build as local IST
  const happyStartIST = new Date(`${y}-${String(m + 1).padStart(2,"0")}-${String(d).padStart(2,"0")}T${String(snap.happyStartHour).padStart(2,"0")}:${String(snap.happyStartMinute).padStart(2,"0")}:00+05:30`);
  const happyEndIST = new Date(`${y}-${String(m + 1).padStart(2,"0")}-${String(d).padStart(2,"0")}T${String(snap.happyEndHour).padStart(2,"0")}:${String(snap.happyEndMinute).padStart(2,"0")}:00+05:30`);
  return { start: happyStartIST, end: happyEndIST };
}

function isHappyHour(ts: Date, snap: RateSnapshot): boolean {
  const ist = toZonedTime(ts, IST);
  const h = ist.getHours(), min = ist.getMinutes();
  const startMins = snap.happyStartHour * 60 + snap.happyStartMinute;
  const endMins = snap.happyEndHour * 60 + snap.happyEndMinute;
  const tsMins = h * 60 + min;
  return tsMins >= startMins && tsMins < endMins;
}

function getRate(snap: RateSnapshot, mode: BillingMode, gameType: GameType, happy: boolean): number {
  if (mode === "PER_FRAME") {
    if (gameType === "SINGLES") return happy ? snap.happyFrameSingles : snap.frameRateSingles;
    return happy ? snap.happyFrameDoubles : snap.frameRateDoubles;
  }
  if (mode === "PER_MINUTE") {
    if (gameType === "SINGLES") return happy ? snap.happyMinuteSingles : snap.minuteRateSingles;
    return happy ? snap.happyMinuteDoubles : snap.minuteRateDoubles;
  }
  // PER_HOUR
  if (gameType === "SINGLES") return happy ? snap.happyHourSingles : snap.hourRateSingles;
  return happy ? snap.happyHourDoubles : snap.hourRateDoubles;
}

/** Split an interval at all happy-hour boundaries within it */
function splitAtHappyBoundaries(interval: Interval, snap: RateSnapshot): Array<Interval & { happy: boolean }> {
  const result: Array<Interval & { happy: boolean }> = [];
  let current = interval.start;

  // We'll check up to 3 days worth to handle cross-midnight sessions
  const days = Math.ceil((interval.end.getTime() - interval.start.getTime()) / 86_400_000) + 1;

  const boundaries: Date[] = [];
  for (let i = 0; i < days; i++) {
    const dayBase = new Date(interval.start.getTime() + i * 86_400_000);
    const { start: hs, end: he } = happyBoundaries(dayBase, snap);
    if (hs > interval.start && hs < interval.end) boundaries.push(hs);
    if (he > interval.start && he < interval.end) boundaries.push(he);
  }
  boundaries.sort((a, b) => a.getTime() - b.getTime());

  for (const boundary of boundaries) {
    if (boundary > current) {
      result.push({ start: current, end: boundary, happy: isHappyHour(current, snap) });
      current = boundary;
    }
  }
  result.push({ start: current, end: interval.end, happy: isHappyHour(current, snap) });
  return result.filter(i => i.end > i.start);
}

/** Build play intervals excluding pauses */
function buildPlayIntervals(input: BillingInput): Interval[] {
  const intervals: Interval[] = [];
  let current = input.startedAt;

  // Sort pauses
  const pauses = [...input.pauseIntervals].sort((a, b) => a.start.getTime() - b.start.getTime());

  for (const pause of pauses) {
    if (pause.start > current && pause.start < input.endedAt) {
      intervals.push({ start: current, end: pause.start });
      current = pause.end;
    }
  }
  if (current < input.endedAt) {
    intervals.push({ start: current, end: input.endedAt });
  }
  return intervals;
}

export function calculateBill(input: BillingInput): BillResult {
  const lineItems: LineItem[] = [];
  let subtotalPaise = 0;

  if (input.mode === "PER_FRAME") {
    for (let f = 0; f < input.frameCount; f++) {
      // Rate is locked at frame start (which we approximate as session start for single frames)
      const frameStart = new Date(
        input.startedAt.getTime() +
          f * input.rateSnapshot.frameDurationMinutes * 60 * 1000
      );
      const happy = isHappyHour(frameStart, input.rateSnapshot);
      const ratePaise = getRate(input.rateSnapshot, "PER_FRAME", input.gameType, happy);
      lineItems.push({
        description: `Frame ${f + 1} (${input.gameType.toLowerCase()}, ${happy ? "happy-hour" : "standard"} rate)`,
        amountPaise: ratePaise,
        isDiscount: false,
      });
      subtotalPaise += ratePaise;
    }
  } else {
    const playIntervals = buildPlayIntervals(input);
    for (const interval of playIntervals) {
      const subIntervals = splitAtHappyBoundaries(interval, input.rateSnapshot);
      for (const sub of subIntervals) {
        const durationMs = sub.end.getTime() - sub.start.getTime();
        const ratePaise = getRate(input.rateSnapshot, input.mode, input.gameType, sub.happy);
        let amount: number;

        if (input.mode === "PER_MINUTE") {
          const minutes = durationMs / 60_000;
          amount = Math.ceil(minutes * ratePaise); // paise per minute
        } else {
          // PER_HOUR — ratePaise is per hour
          const hours = durationMs / 3_600_000;
          amount = Math.ceil(hours * ratePaise);
        }

        const label = input.mode === "PER_MINUTE" ? "per-min" : "per-hr";
        const mins = Math.round(durationMs / 60_000);
        lineItems.push({
          description: `${mins} min (${input.gameType.toLowerCase()}, ${sub.happy ? "happy-hour" : "standard"} ${label})`,
          periodStart: sub.start,
          periodEnd: sub.end,
          amountPaise: amount,
          isDiscount: false,
        });
        subtotalPaise += amount;
      }
    }
  }

  // Discount calculation
  let discountPaise = 0;
  if (!input.noDiscount && subtotalPaise > 0) {
    const winner = resolveBestOf([
      { source: "MEMBERSHIP", discountPaise: Math.floor(subtotalPaise * input.memberDiscountPct / 100) },
      { source: "HAPPY_HOUR", discountPaise: input.happyDiscountPaise ?? 0 },
      { source: "OFFER", discountPaise: input.offerDiscountPaise ?? 0 },
    ], subtotalPaise);
    discountPaise = winner.discountPaise;
    if (discountPaise > 0) {
      const description = winner.source === "MEMBERSHIP"
        ? `Member discount (${input.memberDiscountPct}%)`
        : winner.source === "OFFER"
          ? `Offer discount${input.offerName ? `: ${input.offerName}` : ""}`
          : "Happy-hour discount";
      lineItems.push({ description, amountPaise: -discountPaise, isDiscount: true });
    }
  }

  // Free play deduction
  if (input.memberFreePlayRemainingMins > 0 && input.mode !== "PER_FRAME") {
    const playIntervals = buildPlayIntervals(input);
    const totalPlayMs = playIntervals.reduce(
      (acc, i) => acc + (i.end.getTime() - i.start.getTime()),
      0
    );
    const freePlayMs = input.memberFreePlayRemainingMins * 60_000;
    const applicableMs = Math.min(totalPlayMs, freePlayMs);
    if (applicableMs > 0 && subtotalPaise > 0) {
      const totalPlayMs2 = playIntervals.reduce((a, i) => a + i.end.getTime() - i.start.getTime(), 0);
      const freePlayPaise = Math.floor((applicableMs / totalPlayMs2) * subtotalPaise);
      const cappedFreePlay = Math.min(freePlayPaise, subtotalPaise - discountPaise);
      if (cappedFreePlay > 0) {
        lineItems.push({
          description: `Free play deduction (${Math.round(applicableMs / 60_000)} min)`,
          amountPaise: -cappedFreePlay,
          isDiscount: true,
        });
        discountPaise += cappedFreePlay;
      }
    }
  }

  let totalPaise = Math.max(0, subtotalPaise - discountPaise);
  const minimumBillPaise = input.minimumBillPaise ?? 0;
  const minimumBillApplied = minimumBillPaise > 0 && totalPaise < minimumBillPaise;
  if (minimumBillApplied) totalPaise = minimumBillPaise;

  const gstPct = input.gstTablePct ?? 18;
  const taxableTablePaise = totalPaise;
  const gstPaise = Math.floor((taxableTablePaise * gstPct) / (100 + gstPct));
  const cgstPaise = Math.floor(gstPaise / 2);
  const sgstPaise = gstPaise - cgstPaise;
  const roundOffPaise = 0;

  return {
    lineItems,
    subtotalPaise,
    discountPaise,
    totalPaise,
    taxableTablePaise,
    cgstPaise,
    sgstPaise,
    roundOffPaise,
    minimumBillApplied,
  };
}

export type SplitInput = { playerLabel: string; ratioPct: number; amountPaise: number; customerId?: string };

export function validateSplit(splits: SplitInput[], totalPaise: number): string | null {
  const sumRatio = splits.reduce((a, s) => a + s.ratioPct, 0);
  if (sumRatio !== 100) return `Ratios must sum to 100, got ${sumRatio}`;
  const sumAmount = splits.reduce((a, s) => a + s.amountPaise, 0);
  if (sumAmount !== totalPaise) return `Split amounts (${sumAmount} paise) must equal total (${totalPaise} paise)`;
  return null;
}

export function allocateSplitByPaise(
  playerLabels: string[],
  ratiosPct: number[],
  totalPaise: number
): number[] {
  if (playerLabels.length !== ratiosPct.length || playerLabels.length === 0) return [];
  if (ratiosPct.reduce((sum, ratio) => sum + ratio, 0) !== 100) return [];
  const exact = ratiosPct.map(ratio => (totalPaise * ratio) / 100);
  const floors = exact.map(Math.floor);
  const remainder = totalPaise - floors.reduce((sum, amount) => sum + amount, 0);
  const order = exact
    .map((amount, index) => ({ index, fraction: amount - Math.floor(amount) }))
    .sort((a, b) => b.fraction - a.fraction || a.index - b.index);
  for (let i = 0; i < remainder; i++) floors[order[i].index]++;
  return floors;
}

export function calculateGstExclusive(basePaise: number, gstPct: number) {
  const gstPaise = Math.floor((basePaise * gstPct) / 100);
  const cgstPaise = Math.floor(gstPaise / 2);
  const sgstPaise = gstPaise - cgstPaise;
  return { taxablePaise: basePaise, cgstPaise, sgstPaise, grossPaise: basePaise + cgstPaise + sgstPaise };
}
