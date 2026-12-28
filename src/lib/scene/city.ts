/** Lays out the city. No drawing here, so it can also run at build time and in tests. */
export type RoofKind = 'flat' | 'step' | 'slant' | 'dome' | 'tank' | 'spire' | 'saw' | 'parapet';
export type Sign = 'HOTEL' | 'CAFE' | 'OPEN';
export type Depth = 0 | 1 | 2;

/** x, y from the building's top left; r decides when the light comes on. */
export interface Window {
  x: number;
  y: number;
  w: number;
  h: number;
  r: number;
}

export interface Building {
  id: number;
  depth: Depth;
  x: number;
  /** Roof line, measured down from the top of the city. */
  y: number;
  w: number;
  h: number;
  roof: RoofKind;
  /** Which side the shaded face is on. */
  shade: 1 | -1;
  /** Gaps between floor ledges, 0 for none. */
  ledge: number;
  windows: Window[];
  sign?: Sign;
}

export interface CityOptions {
  width: number;
  /** From the tallest possible roof to street level. */
  height: number;
  seed: number;
  /** Extra floors under every building. Upright phones use it to raise the skyline above the card. */
  lift?: number;
}

const ROOFS: RoofKind[] = ['flat', 'step', 'slant', 'dome', 'tank', 'spire', 'saw', 'parapet'];
/** Per depth: lowest and tallest, narrowest and widest, window cell, gap between buildings. */
const ROWS = [
  { lo: 0.4, hi: 0.74, w0: 32, w1: 66, cell: 8, gap: 3 },
  { lo: 0.26, hi: 0.58, w0: 54, w1: 104, cell: 13, gap: 7 },
  { lo: 0.09, hi: 0.27, w0: 84, w1: 158, cell: 20, gap: 44 },
] as const;

function random(seed: number) {
  let s = seed;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

function windowsFor(w: number, h: number, cell: number, r: () => number): Window[] {
  const out: Window[] = [];
  const style = r();
  // Small panes, wide office bands, or tall slots.
  const [ww, wh, dx, dy] =
    style < 0.55 ? [0.44, 0.58, 1, 1.3] : style < 0.8 ? [1.15, 0.36, 1.55, 1.15] : [0.3, 1.05, 0.85, 1.75];
  const cols = Math.max(1, Math.floor((w - cell) / (cell * dx)));
  const left = (w - (cols - 1) * cell * dx - cell * ww) / 2;
  for (let y = cell * 1.15; y < h - cell; y += cell * dy) {
    for (let c = 0; c < cols; c++) out.push({ x: left + c * cell * dx, y, w: cell * ww, h: cell * wh, r: r() });
  }
  return out;
}

export function buildCity({ width, height, seed, lift = 0 }: CityOptions): Building[] {
  const r = random(seed);
  const city: Building[] = [];
  // Low behind the card on the left, tallest right of centre.
  const swell = (x: number) => 0.8 + 0.3 * Math.exp(-(((x / width - 0.66) / 0.2) ** 2));
  ROWS.forEach((row, d) => {
    let turn = Math.floor(r() * ROOFS.length);
    for (let x = -14 - r() * 20; x < width + 10; ) {
      const w = row.w0 + r() * (row.w1 - row.w0);
      const h = lift + (height - lift) * (row.lo + r() * (row.hi - row.lo)) * (d === 2 ? 1 : swell(x + w / 2));
      // Walk through the roofs with small skips, so neighbours never match.
      turn += 1 + Math.floor(r() * 3);
      city.push({
        id: city.length,
        depth: d as Depth,
        x,
        y: height - h,
        w,
        h,
        roof: ROOFS[turn % ROOFS.length],
        shade: r() > 0.3 ? 1 : -1,
        ledge: r() > 0.62 ? row.cell * (4 + Math.floor(r() * 4)) : 0,
        windows: windowsFor(w, h, row.cell, r),
      });
      x += w + r() * row.gap;
    }
  });

  // One sign in each third of the open side, on the tallest building there.
  const mids = city.filter((b) => b.depth === 1 && b.x > width * 0.44 && b.x + b.w < width - 8);
  (['HOTEL', 'CAFE', 'OPEN'] as const).forEach((sign, i) => {
    const third = mids.slice(Math.floor((i * mids.length) / 3), Math.floor(((i + 1) * mids.length) / 3));
    const host = third.sort((p, q) => q.h - p.h)[0];
    if (host) host.sign = sign;
  });
  return city;
}

/** The building under a point, nearest layer first. `y` runs down from the top of the city. */
export function buildingAt(city: Building[], x: number, y: number): Building | null {
  for (let i = city.length - 1; i >= 0; i--) {
    const b = city[i];
    if (y >= b.y && x >= b.x && x <= b.x + b.w) return b;
  }
  return null;
}
