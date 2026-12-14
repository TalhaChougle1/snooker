export type StampAwardInput = {
  premium: boolean;
  paidSessionId: string;
  existingSessionEvent: boolean;
};

export function stampsForPaidSession(input: StampAwardInput) {
  if (input.existingSessionEvent) return 0;
  return input.premium ? 2 : 1;
}

export function applyStampUnlock(stamps: number, unlockCount: number) {
  const safeUnlock = Math.max(1, unlockCount);
  const unlockedRewards = Math.floor(stamps / safeUnlock);
  return {
    remainingStamps: stamps % safeUnlock,
    unlockedRewards,
  };
}
