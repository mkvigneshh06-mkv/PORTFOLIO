import { keys, type SceneKey } from './keys.ts';

export interface Blend {
  /** Index of the scene being left and the one being entered. */
  a: number;
  b: number;
  /** 0 is all `a`, 1 is all `b`. */
  t: number;
  state: SceneKey;
}

const channels = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

export function mixHex(p: string, q: string, t: number): string {
  const [a, b] = [channels(p), channels(q)];
  return '#' + a.map((v, i) => Math.round(v + (b[i] - v) * t).toString(16).padStart(2, '0')).join('');
}

function mix<T>(p: T, q: T, t: number): T {
  if (typeof p === 'number') return (p + ((q as number) - p) * t) as T;
  if (typeof p === 'string') return mixHex(p, q as string, t) as T;
  if (Array.isArray(p)) return p.map((v, i) => mix(v, (q as unknown[])[i], t)) as T;
  return Object.fromEntries(Object.entries(p as object).map(([k, v]) => [k, mix(v, (q as Record<string, unknown>)[k], t)])) as T;
}

export function blendAt(f: number): Blend {
  const last = keys.length - 1;
  if (f <= keys[0].f) return { a: 0, b: 0, t: 0, state: keys[0] };
  if (f >= keys[last].f) return { a: last, b: last, t: 0, state: keys[last] };
  const b = keys.findIndex((k) => k.f > f);
  const a = b - 1;
  const t = (f - keys[a].f) / (keys[b].f - keys[a].f);
  return { a, b, t, state: t === 0 ? keys[a] : mix(keys[a], keys[b], t) };
}

function luminance(hex: string): number {
  const [r, g, b] = channels(hex).map((v) => {
    const s = v / 255;
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** WCAG contrast ratio between two hex colours. */
export function contrast(p: string, q: string): number {
  const [hi, lo] = [luminance(p), luminance(q)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}
