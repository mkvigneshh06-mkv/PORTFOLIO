import { mainStations, stations, type Station } from './stations.ts';

export const MIN = 86;
export const MAX = 108;
/** Share of the scroll between two stations, at each end, where the dial holds still. */
export const HOLD = 0.24;

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
/** Keeps dial readings free of 97.30000000000001. */
const tidy = (f: number) => Math.round(f * 1e4) / 1e4;

export const clampFreq = (f: number) => tidy(Math.min(MAX, Math.max(MIN, f)));

export function signalOf(s: Station, f: number): number {
  return clamp01((s.width - Math.abs(f - s.f)) / (s.width * 0.65));
}

export function strongest(f: number): { station: Station | null; signal: number } {
  let station: Station | null = null;
  let signal = 0;
  for (const s of stations) {
    const v = signalOf(s, f);
    if (v > signal) [station, signal] = [s, v];
  }
  return { station, signal };
}

export function freqToProgress(f: number): number {
  const last = mainStations.length - 1;
  if (f <= mainStations[0].f) return 0;
  if (f >= mainStations[last].f) return 1;
  const i = mainStations.findIndex((s) => s.f > f) - 1;
  const a = mainStations[i].f;
  const x = (f - a) / (mainStations[i + 1].f - a);
  return (i + (x < 1e-3 ? 0 : HOLD + x * (1 - 2 * HOLD))) / last;
}

export function progressToFreq(p: number): number {
  const last = mainStations.length - 1;
  const u = clamp01(p) * last;
  const i = Math.min(last - 1, Math.floor(u));
  const x = clamp01((u - i - HOLD) / (1 - 2 * HOLD));
  const a = mainStations[i].f;
  return tidy(a + x * (mainStations[i + 1].f - a));
}

const nearestMain = (f: number) =>
  mainStations.reduce((a, b) => (Math.abs(b.f - f) < Math.abs(a.f - f) ? b : a));

/** Where the radio settles if you let go at `f`. */
export const driftTarget = (f: number) => (strongest(f).station ?? nearestMain(f)).f;

/**
 * Where the radio settles after someone pauses in static. It never undoes their last move:
 * if the nearest station is behind them, it carries on to the next one.
 */
export function settleTarget(f: number, dir: number): number {
  const near = driftTarget(f);
  if (!dir || (near - f) * dir >= 0) return near;
  return stepStation(f, dir > 0 ? 1 : -1);
}

export function stepStation(f: number, dir: 1 | -1): number {
  const ahead = mainStations.filter((s) => (s.f - f) * dir > 0.05);
  if (!ahead.length) return dir > 0 ? mainStations.at(-1)!.f : mainStations[0].f;
  return dir > 0 ? ahead[0].f : ahead.at(-1)!.f;
}

/** Bends a dial position so it moves slowly around a station, like a real detent. */
export function detent(f: number): number {
  for (const s of stations) {
    const reach = s.hidden ? 0.2 : 0.5;
    const d = f - s.f;
    if (Math.abs(d) < reach) return s.f + Math.sign(d) * reach * (Math.abs(d) / reach) ** 1.6;
  }
  return f;
}
