import { mixHex } from './blend.ts';
import type { SceneKey } from './keys.ts';

type Ctx = CanvasRenderingContext2D;
const TAU = Math.PI * 2;

interface Star { x: number; y: number; s: number; p: number }
interface Cloud { x: number; y: number; w: number; v: number; rows: [number, number][] }

/** Everything behind the buildings. Positions are shares of the width and horizon height. */
export class Sky {
  private stars: Star[] = Array.from({ length: 140 }, () => ({
    x: Math.random(), y: Math.random() ** 1.3 * 0.8, s: 0.7 + Math.random() * 1.4, p: Math.random() * TAU,
  }));
  private clouds: Cloud[] = Array.from({ length: 7 }, (_, i) => ({
    x: (i + Math.random() * 0.6) / 7,
    y: 0.1 + ((i * 0.37) % 1) * 0.42,
    w: 0.1 + Math.random() * 0.13,
    v: 0.000006 + Math.random() * 0.000008,
    rows: [[0.2, 0.52], [0, 1], [0.34, 0.78]],
  }));
  private river: HTMLCanvasElement | null = null;

  /** The Milky Way, only seen when the whole city is dark. */
  private milkyWay(): HTMLCanvasElement {
    if (this.river) return this.river;
    const c = document.createElement('canvas');
    c.width = 900;
    c.height = 520;
    const g = c.getContext('2d')!;
    g.translate(450, 260);
    g.rotate(-0.42);
    for (const [ry, a] of [[150, 0.05], [96, 0.07], [48, 0.09]]) {
      g.save();
      g.scale(1, ry / 520);
      const glow = g.createRadialGradient(0, 0, 0, 0, 0, 520);
      glow.addColorStop(0, `rgba(214,190,255,${a * 2})`);
      glow.addColorStop(1, 'rgba(214,190,255,0)');
      g.fillStyle = glow;
      g.fillRect(-520, -520, 1040, 1040);
      g.restore();
    }
    for (let i = 0; i < 1500; i++) {
      const y = (Math.random() + Math.random() + Math.random() - 1.5) * 105;
      g.globalAlpha = 0.25 + Math.random() * 0.75;
      g.fillStyle = Math.random() > 0.85 ? '#ffd9c0' : '#ffffff';
      const s = Math.random() ** 4 * 1.8 + 0.5;
      g.fillRect((Math.random() - 0.5) * 1040, y, s, s);
    }
    return (this.river = c);
  }

  draw(g: Ctx, W: number, base: number, cityH: number, lift: number, L: SceneKey, darkness: number, now: number, dt: number) {
    const grad = g.createLinearGradient(0, 0, 0, base);
    grad.addColorStop(0, L.sky[0]);
    grad.addColorStop(0.52, L.sky[1]);
    grad.addColorStop(0.94, L.sky[2]);
    g.fillStyle = grad;
    g.fillRect(0, 0, W, base + 80);

    const clear = 1 - L.rain;
    if (darkness > 0.02 && clear > 0) {
      g.globalAlpha = Math.min(1, darkness ** 1.6) * clear;
      const w = Math.max(W * 1.05, 700);
      g.drawImage(this.milkyWay(), (W - w) / 2, -base * 0.12, w, w * 0.578);
    }
    const stars = Math.max(L.stars, darkness * clear);
    if (stars > 0.01) {
      g.fillStyle = '#fff';
      for (const s of this.stars) {
        g.globalAlpha = stars * (0.35 + s.s * 0.3) * (dt ? 0.8 + 0.2 * Math.sin(now / 1400 + s.p) : 1);
        g.fillRect(s.x * W, s.y * base * 0.75, s.s, s.s);
      }
    }

    if (L.moon > 0.02) {
      const r = Math.min(W, base) * 0.068;
      const [x, y] = [W * (W < 760 ? 0.78 : 0.7), base * (W < 760 ? 0.19 : 0.2) + (1 - L.moon) * base * 0.12];
      g.fillStyle = '#ffe6d6';
      for (const [k, a] of [[2.5, 0.05], [1.65, 0.08], [1, 1]]) {
        g.globalAlpha = L.moon * a;
        g.beginPath();
        g.arc(x, y, r * k, 0, TAU);
        g.fill();
      }
      g.fillStyle = '#e8bfae';
      g.globalAlpha = L.moon * 0.55;
      for (const [cx, cy, cr] of [[-0.35, -0.2, 0.2], [0.18, 0.3, 0.26], [0.36, -0.32, 0.12], [-0.3, 0.42, 0.11]]) {
        g.beginPath();
        g.arc(x + cx * r, y + cy * r, cr * r, 0, TAU);
        g.fill();
      }
    }

    if (L.sun > -0.21) {
      const r = Math.min(W * 0.62, cityH - lift) * 0.15;
      const [x, y] = [W * (W < 760 ? 0.66 : 0.685), base - lift - (cityH - lift) * (0.34 + L.sun * 1.05)];
      g.fillStyle = '#fff3c4';
      for (const [k, a] of [[3.1, 0.1], [2.2, 0.14], [1.5, 0.3], [1, 1]]) {
        g.globalAlpha = a;
        g.beginPath();
        g.arc(x, y, r * k, 0, TAU);
        g.fill();
      }
    }

    if (L.cloud > 0.03) {
      g.fillStyle = mixHex(L.sky[2], '#ffffff', 0.22);
      const h = Math.max(7, base * 0.014);
      for (const c of this.clouds) {
        c.x += c.v * dt;
        if (c.x > 1.1) c.x = -c.w - 0.1;
        g.globalAlpha = L.cloud * 0.4;
        g.beginPath();
        c.rows.forEach(([a, b], i) => {
          const w = Math.max(c.w * W, 90);
          g.roundRect(c.x * W + a * w, c.y * base + i * h * 0.86, (b - a) * w, h, h / 2);
        });
        g.fill();
      }
    }
    g.globalAlpha = 1;
  }
}
