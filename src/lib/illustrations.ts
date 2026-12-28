/** The sums behind the three illustrations. Every amount here is invented for the drawing. */

export type NutrientStatus = 'below' | 'within' | 'above';

export function nutrientStatus(amount: number, low: number, upper: number): NutrientStatus {
  return amount < low ? 'below' : amount > upper ? 'above' : 'within';
}

/** Health readings stay as the word "sample", so nobody can mistake them for a measurement. */
export function tiltPacket(deg: number) {
  return { z_angle: deg, heart_rate: 'sample', spo2: 'sample', gps_valid: true };
}
export const packetText = (deg: number) => JSON.stringify(tiltPacket(deg), null, 2);

/** The nearest value that can be written with this many bits, evenly spread from min to max. */
export function quantise(value: number, bits: number, min: number, max: number): number {
  const steps = 2 ** bits - 1;
  const at = Math.min(1, Math.max(0, (value - min) / (max - min)));
  return min + (Math.round(at * steps) / steps) * (max - min);
}

export const BITS = [16, 4, 3] as const;
export const possibleValues = (bits: number) => `${(2 ** bits).toLocaleString('en-GB')} possible values`;

export function storedCurve(bits: number) {
  return Array.from({ length: 72 }, (_, i) => {
    const x = i / 71;
    const value = 0.58 * Math.sin(x * 7.4 + 0.5) + 0.34 * Math.sin(x * 15.1 + 2);
    return { x, value, stored: quantise(value, bits, -1, 1) };
  });
}
export const CURVE = { w: 640, h: 260, pad: 14 };
const px = (x: number) => (CURVE.pad + x * (CURVE.w - CURVE.pad * 2)).toFixed(1);
export const curveY = (v: number) => (CURVE.h / 2 - v * (CURVE.h / 2 - CURVE.pad)).toFixed(1);
export const originalPath = () => storedCurve(16).map((p, i) => `${i ? 'L' : 'M'}${px(p.x)} ${curveY(p.value)}`).join('');
export const storedPath = (bits: number) =>
  storedCurve(bits).map((p, i, all) => {
    const from = i ? (all[i - 1].x + p.x) / 2 : p.x;
    const to = i < all.length - 1 ? (all[i + 1].x + p.x) / 2 : p.x;
    return `${i ? 'L' : 'M'}${px(from)} ${curveY(p.stored)}L${px(to)} ${curveY(p.stored)}`;
  }).join('');

export type Food = 'rice' | 'dal' | 'greens' | 'curd';
export type Jar = 'a' | 'b' | 'c';
export const FOODS: { id: Food; name: string; gives: Record<Jar, number> }[] = [
  { id: 'rice', name: 'rice', gives: { a: 1, b: 0, c: 2 } },
  { id: 'dal', name: 'dal', gives: { a: 3, b: 2, c: 0 } },
  { id: 'greens', name: 'greens', gives: { a: 0, b: 3, c: 1 } },
  { id: 'curd', name: 'curd', gives: { a: 2, b: 0, c: 3 } },
];
export const JARS: Jar[] = ['a', 'b', 'c'];
export const RANGE = { low: 5, upper: 10, brim: 13 };
export const PLATE_ROOM = 8;
export const START_PLATE: Food[] = ['rice', 'dal', 'greens'];
export const STATUS_WORDS: Record<NutrientStatus, string> = {
  below: 'Below range',
  within: 'Within range',
  above: 'Above the limit',
};

export function plateTotals(plate: Food[]): Record<Jar, number> {
  const sum = { a: 0, b: 0, c: 0 };
  for (const id of plate) {
    const { gives } = FOODS.find((f) => f.id === id)!;
    for (const j of JARS) sum[j] += gives[j];
  }
  return sum;
}
export const jarFill = (amount: number) => Math.min(1, amount / RANGE.brim);
/** Where each portion sits: spread around the plate, with the last one in the middle. */
export const plateSpot = (i: number) => {
  if (i === PLATE_ROOM - 1) return { x: 120, y: 120 };
  const a = (((i * 5) % (PLATE_ROOM - 1)) / (PLATE_ROOM - 1)) * Math.PI * 2 - 2.4;
  return { x: Math.round(120 + Math.cos(a) * 61), y: Math.round(120 + Math.sin(a) * 61) };
};
