export function calculateBookingRefundPaise(
  advancePaise: number,
  msUntilSlot: number
): number {
  if (advancePaise <= 0) return 0;
  if (msUntilSlot >= 60 * 60 * 1000) {
    return Math.floor(advancePaise * 0.5);
  }
  return 0;
}
