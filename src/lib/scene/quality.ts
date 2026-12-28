export type Tier = 'high' | 'medium' | 'low';

export const SAMPLE = 90;
const SLOW_MS = 24;

export const TIERS: Record<Tier, { ratio: number; drops: number; rain: number; fps: number }> = {
  high: { ratio: 2, drops: 64, rain: 150, fps: 60 },
  medium: { ratio: 1.5, drops: 34, rain: 90, fps: 60 },
  low: { ratio: 1, drops: 0, rain: 50, fps: 30 },
};

/** Drops one level when half of the last 90 frames were slow. It never climbs back, to avoid flicker. */
export function nextTier(tier: Tier, frameMs: number[]): Tier {
  if (frameMs.length < SAMPLE || tier === 'low') return tier;
  const slow = frameMs.slice(-SAMPLE).filter((ms) => ms > SLOW_MS).length;
  return slow >= SAMPLE / 2 ? (tier === 'high' ? 'medium' : 'low') : tier;
}

export function firstTier(): Tier {
  const nav = navigator as Navigator & { deviceMemory?: number; connection?: { saveData?: boolean } };
  if (nav.connection?.saveData || (nav.deviceMemory ?? 8) <= 2) return 'low';
  return innerWidth < 760 || (nav.hardwareConcurrency ?? 8) <= 4 ? 'medium' : 'high';
}
