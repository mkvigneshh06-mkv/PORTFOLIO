import { mixHex } from './blend.ts';
import type { Building } from './city.ts';
import { keys, type SceneKey } from './keys.ts';

/** How a visitor left a building: as designed, everything on, or dark. */
export type Lights = 'auto' | 'on' | 'off';

type Ctx = CanvasRenderingContext2D;

function layer(w: number, h: number, ratio: number): Ctx {
  const c = document.createElement('canvas');
  c.width = Math.ceil(w * ratio);
  c.height = Math.ceil(h * ratio);
  const g = c.getContext('2d')!;
  g.setTransform(ratio, 0, 0, ratio, 0, 0);
  return g;
}

function outline(g: Ctx, b: Building, foot: number) {
  const { x, y, w } = b;
  const u = Math.min(w, 60) / 60;
  g.beginPath();
  g.moveTo(x, foot);
  switch (b.roof) {
    case 'slant':
      g.lineTo(x, y + 15 * u);
      g.lineTo(x + w, y);
      break;
    case 'step':
      g.lineTo(x, y + 20 * u);
      g.lineTo(x + w * 0.18, y + 20 * u);
      g.lineTo(x + w * 0.18, y + 8 * u);
      g.lineTo(x + w * 0.32, y + 8 * u);
      g.lineTo(x + w * 0.32, y);
      g.lineTo(x + w * 0.68, y);
      g.lineTo(x + w * 0.68, y + 8 * u);
      g.lineTo(x + w * 0.82, y + 8 * u);
      g.lineTo(x + w * 0.82, y + 20 * u);
      g.lineTo(x + w, y + 20 * u);
      break;
    case 'saw': {
      const n = Math.max(2, Math.round(w / 26));
      for (let i = 0; i < n; i++) {
        g.lineTo(x + (w * i) / n, y);
        g.lineTo(x + (w * (i + 1)) / n, y + 11 * u);
      }
      break;
    }
    default:
      g.lineTo(x, y);
      g.lineTo(x + w, y);
  }
  g.lineTo(x + w, foot);
  g.closePath();
}

/** Tanks, domes, masts and boxes that sit on a roof. */
function rooftop(g: Ctx, b: Building) {
  const { x, y, w } = b;
  const u = [0.7, 1, 1.5][b.depth];
  const cx = x + w / 2;
  if (b.roof === 'dome') {
    g.beginPath();
    g.ellipse(cx, y, w * 0.3, w * 0.24, 0, Math.PI, 0);
    g.fill();
    g.fillRect(cx - 0.8 * u, y - w * 0.24 - 9 * u, 1.6 * u, 10 * u);
  } else if (b.roof === 'tank') {
    const tw = Math.min(24 * u, w * 0.4);
    const tx = x + w * 0.24;
    g.fillRect(tx, y - 10 * u, 2 * u, 10 * u);
    g.fillRect(tx + tw - 2 * u, y - 10 * u, 2 * u, 10 * u);
    g.fillRect(tx - u, y - 28 * u, tw + 2 * u, 18 * u);
    g.beginPath();
    g.moveTo(tx - 2 * u, y - 28 * u);
    g.lineTo(tx + tw / 2, y - 37 * u);
    g.lineTo(tx + tw + 2 * u, y - 28 * u);
    g.fill();
  } else if (b.roof === 'spire') {
    g.fillRect(cx - w * 0.17, y - 9 * u, w * 0.34, 10 * u);
    g.beginPath();
    g.moveTo(cx - 3 * u, y - 8 * u);
    g.lineTo(cx, y - 46 * u);
    g.lineTo(cx + 3 * u, y - 8 * u);
    g.fill();
  } else if (b.roof === 'flat') {
    g.fillRect(x + w * 0.14, y - 8 * u, w * 0.26, 9 * u);
    g.fillRect(x + w * 0.62, y - 5 * u, w * 0.2, 6 * u);
    g.fillRect(x + w * 0.5, y - 22 * u, 1.4 * u, 22 * u);
    g.fillRect(x + w * 0.5 - 5 * u, y - 18 * u, 11 * u, 1.2 * u);
  } else if (b.roof === 'parapet') {
    for (let px = x; px < x + w - 2; px += 11 * u) g.fillRect(px, y - 4 * u, 6 * u, 5 * u);
    g.fillRect(x, y - 1, w, 3 * u);
  }
}

function building(g: Ctx, b: Building, k: SceneKey, lights: Lights, foot: number) {
  const body = k.layers[b.depth];
  const pale = mixHex(body, k.haze, [0.42, 0.3, 0.1][b.depth]);
  const fill = g.createLinearGradient(0, b.y, 0, foot);
  fill.addColorStop(0, body);
  fill.addColorStop(1, pale);
  g.fillStyle = fill;
  rooftop(g, b);
  outline(g, b, foot);
  g.fill();

  g.save();
  outline(g, b, foot);
  g.clip();
  // The side turned away from the light.
  const face = b.w * 0.24;
  g.fillStyle = mixHex(body, '#05020a', 0.45);
  g.globalAlpha = 0.34;
  g.fillRect(b.shade > 0 ? b.x + b.w - face : b.x, b.y - 2, face, foot - b.y + 2);
  // Light catching the roof edge and the lit side.
  g.fillStyle = k.rim;
  g.globalAlpha = 0.1 + k.glow * 0.2;
  g.fillRect(b.shade > 0 ? b.x : b.x + b.w - 1.4, b.y, 1.4, foot - b.y);
  if (b.roof !== 'slant' && b.roof !== 'saw') g.fillRect(b.x, b.y, b.w, 1.4);
  if (b.ledge) {
    g.fillStyle = mixHex(body, '#05020a', 0.6);
    g.globalAlpha = 0.4;
    for (let y = b.y + b.ledge; y < foot; y += b.ledge) g.fillRect(b.x, y, b.w, 1.5);
  }

  const share = lights === 'on' ? 0.94 : lights === 'off' ? 0 : k.lit;
  const dark = mixHex(body, '#05020a', 0.5);
  for (const p of b.windows) {
    const lit = p.r < share;
    // Mostly warm, a few cooler rooms, and one in thirty with a television on.
    const tone = (p.r * 997) % 1;
    g.fillStyle = !lit ? dark : tone > 0.965 ? '#9fd4ea' : tone > 0.75 ? mixHex(k.window, '#ffffff', 0.4) : k.window;
    g.globalAlpha = !lit ? 0.3 : 0.5 + ((p.r * 131) % 1) * 0.5;
    g.fillRect(b.x + p.x, b.y + p.y, p.w, p.h);
  }
  g.restore();
  g.globalAlpha = 1;
}

/**
 * The city, painted once per scene and reused every frame.
 * `back` holds the far and middle rows, `front` the near row, so traffic can pass between them.
 */
export class Plates {
  private sets: ({ back: Ctx; front: Ctx } | null)[] = keys.map(() => null);
  readonly lights = new Map<number, Lights>();
  readonly city: Building[];
  readonly width: number;
  readonly height: number;
  private readonly ratio: number;

  constructor(city: Building[], width: number, height: number, ratio: number) {
    this.city = city;
    this.width = width;
    this.height = height;
    this.ratio = ratio;
  }

  has(i: number) {
    return this.sets[i] !== null;
  }

  private rows(front: boolean) {
    return this.city.filter((b) => (b.depth === 2) === front);
  }

  get(i: number): { back: HTMLCanvasElement; front: HTMLCanvasElement } {
    let set = this.sets[i];
    if (!set) {
      set = { back: layer(this.width, this.height, this.ratio), front: layer(this.width, this.height, this.ratio) };
      for (const front of [false, true]) {
        const g = front ? set.front : set.back;
        for (const b of this.rows(front)) building(g, b, keys[i], this.lights.get(b.id) ?? 'auto', this.height);
      }
      this.sets[i] = set;
    }
    return { back: set.back.canvas, front: set.front.canvas };
  }

  /** Repaints one building, and whatever overlaps it, in every plate already made. */
  setLights(b: Building, lights: Lights) {
    this.lights.set(b.id, lights);
    const front = b.depth === 2;
    this.sets.forEach((set, i) => {
      if (!set) return;
      const g = front ? set.front : set.back;
      g.save();
      g.beginPath();
      g.rect(b.x - 6, 0, b.w + 12, this.height);
      g.clip();
      g.clearRect(b.x - 6, 0, b.w + 12, this.height);
      for (const o of this.rows(front)) {
        if (o.x - 8 < b.x + b.w + 6 && o.x + o.w + 8 > b.x - 6) building(g, o, keys[i], this.lights.get(o.id) ?? 'auto', this.height);
      }
      g.restore();
    });
  }

  /** Everything dark, or everything as it was. Plates repaint when next needed. */
  setAll(lights: Lights) {
    if (lights === 'auto') this.lights.clear();
    else for (const b of this.city) this.lights.set(b.id, lights);
    this.sets = keys.map(() => null);
  }

  /** Share of buildings a visitor has switched off, 0 to 1. */
  darkness() {
    let off = 0;
    for (const v of this.lights.values()) if (v === 'off') off++;
    return off / this.city.length;
  }
}

/** One neon sign, lit, on a transparent canvas. Drawn over the city each frame so it can flicker. */
export function neonSprite(text: string, ratio: number): { canvas: HTMLCanvasElement; w: number; h: number; pad: number } {
  const pad = 26;
  const w = 24;
  const h = text.length * 19 + 14;
  const g = layer(w + pad * 2, h + pad * 2, ratio);
  g.translate(pad, pad);
  g.fillStyle = '#1a0410';
  g.fillRect(0, 0, w, h);
  g.shadowColor = '#ff3f62';
  g.strokeStyle = '#ff7189';
  g.lineWidth = 1.7;
  for (const blur of [22, 8]) {
    g.shadowBlur = blur * ratio;
    g.strokeRect(2.5, 2.5, w - 5, h - 5);
  }
  g.font = '15px "Krona One", sans-serif';
  g.textAlign = 'center';
  g.fillStyle = '#ffe1da';
  [...text].forEach((c, i) => g.fillText(c, w / 2, 23 + i * 19));
  return { canvas: g.canvas, w, h, pad };
}
