import type { Tuner } from '../tuning/tuner.ts';
import { blendAt, mixHex, type Blend } from './blend.ts';
import { buildCity, buildingAt, type Building } from './city.ts';
import { Glass } from './glass.ts';
import { keys } from './keys.ts';
import { neonSprite, Plates } from './plates.ts';
import { firstTier, nextTier, SAMPLE, TIERS, type Tier } from './quality.ts';
import { Sky } from './sky.ts';

export interface Scene {
  /** `page` leans in a little and draws half as often. */
  setMode(mode: 'home' | 'page'): void;
  /** Switch the lights of whatever building is at this point on screen. `darken` always tries off first. */
  tap(x: number, y: number, darken?: boolean): boolean;
  /** How many buildings have been switched off. */
  dark(): number;
  setAllLights(on: boolean): void;
  darkness(): number;
  wipe(x: number, y: number): void;
  fogAt(x: number, y: number): number;
  /** Called with 0 to 1 whenever buildings are switched off or on. */
  onLights(fn: (darkness: number) => void): () => void;
  /** Write the light colours again, after a page change clears them. */
  relight(): void;
}

interface Car { x: number; v: number; len: number; red: boolean }
interface Neon { b: Building; art: ReturnType<typeof neonSprite>; next: number }

const STATIC_FPS = 8;

function noiseTile(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = c.height = 160;
  const g = c.getContext('2d')!;
  const d = g.createImageData(160, 160);
  for (let i = 0; i < d.data.length; i += 4) {
    const v = Math.random() * 255;
    d.data[i] = v;
    d.data[i + 1] = v * 0.95;
    d.data[i + 2] = v * 0.98;
    d.data[i + 3] = 255;
  }
  g.putImageData(d, 0, 0);
  return c;
}

export function createScene(canvas: HTMLCanvasElement, tuner: Tuner): Scene {
  const holder = canvas.parentElement!;
  const sill = document.querySelector<HTMLElement>('#sill')!;
  const root = document.documentElement;
  const g = canvas.getContext('2d', { alpha: false })!;
  const still = matchMedia('(prefers-reduced-motion: reduce)');

  const sky = new Sky();
  const glass = new Glass();
  const noise = [noiseTile(), noiseTile(), noiseTile()];
  const listeners = new Set<(d: number) => void>();

  let tier: Tier = firstTier();
  let mode: 'home' | 'page' = root.dataset.view === 'home' ? 'home' : 'page';
  let W = 0;
  let H = 0;
  let cityH = 0;
  let lift = 0;
  /** Where the city meets the sill, and how far we lean in. Both ease between pages. */
  let base = -1;
  let baseTo = 0;
  let zoom = mode === 'page' ? 1.07 : 1;
  let plates!: Plates;
  let neon: Neon[] = [];
  let cars: Car[] = [];
  let rain: { x: number; y: number; k: number }[] = [];
  let blend: Blend = blendAt(tuner.get().freq);
  let dirty = true;
  let raf = 0;
  let last = 0;
  const times: number[] = [];

  const wideAwake = () => !still.matches;

  function measure() {
    baseTo = sill.getBoundingClientRect().top + 3;
    if (base < 0 || still.matches) base = baseTo;
    dirty = true;
  }

  function tellLights() {
    dirty = true;
    for (const fn of listeners) fn(plates.darkness());
  }

  function resize(force = false) {
    const [w, h] = [holder.clientWidth, holder.clientHeight];
    if (!force && w === W && h === H) return;
    const ratio = Math.min(devicePixelRatio || 1, TIERS[tier].ratio);
    canvas.width = Math.round(w * ratio);
    canvas.height = Math.round(h * ratio);
    g.setTransform(ratio, 0, 0, ratio, 0, 0);
    const lights = plates?.lights;
    const allDark = plates?.darkness() > 0.995;
    const sameCity = w === W && h === H;
    [W, H] = [w, h];
    const upright = W < 760 && H > W;
    lift = upright ? Math.round(H * 0.37) : 0;
    cityH = Math.round(H * (upright ? 0.8 : 0.82));
    const city = buildCity({ width: W, height: cityH, seed: 11, lift });
    plates = new Plates(city, W, cityH, ratio);
    if (sameCity && lights) for (const [id, v] of lights) plates.lights.set(id, v);
    else if (allDark) plates.setAll('off');
    if (!sameCity && lights?.size) tellLights();
    glass.resize(W, H, TIERS[tier].drops);
    neon = city.filter((b) => b.sign).map((b, i) => ({ b, art: neonSprite(b.sign!, ratio), next: 3000 + i * 5200 }));
    cars = Array.from({ length: Math.round(12 + W / 70) }, (_, i) => ({
      x: Math.random() * W, v: (0.07 + Math.random() * 0.14) * (i % 2 ? 1 : -1), len: 26 + Math.random() * 56, red: i % 2 === 1,
    }));
    rain = Array.from({ length: TIERS[tier].rain }, () => ({ x: Math.random() * W, y: Math.random() * H, k: 0.6 + Math.random() }));
    measure();
    prepare();
  }

  /** Paint the other plates while nothing else is happening, nearest first. */
  function prepare() {
    const mine = plates;
    const idle = window.requestIdleCallback ?? ((cb: () => void) => setTimeout(cb, 60));
    const next = () => {
      if (mine !== plates) return;
      const todo = keys.map((_, i) => i).filter((i) => !plates.has(i)).sort((p, q) => Math.abs(p - blend.a) - Math.abs(q - blend.a));
      if (!todo.length) return;
      plates.get(todo[0]);
      idle(next);
    };
    idle(next);
  }

  function light() {
    const { panel, rim, glow } = blend.state;
    root.style.setProperty('--panel', panel);
    root.style.setProperty('--rim', rim);
    root.style.setProperty('--glow', glow.toFixed(3));
  }

  function traffic(dt: number) {
    const L = blend.state;
    const drop = lift + (cityH - lift) * 0.13;
    const y = base - drop;
    g.fillStyle = mixHex(L.layers[1], L.layers[2], 0.62);
    g.fillRect(0, y, W, 12);
    for (let x = 34; x < W; x += 158) g.fillRect(x, y + 10, 15, drop);
    g.fillStyle = L.rim;
    g.globalAlpha = 0.28 * L.glow;
    g.fillRect(0, y, W, 1.4);
    const shown = Math.ceil(cars.length * Math.min(1, 0.25 + L.traffic * 0.75));
    for (let i = 0; i < cars.length; i++) {
      const c = cars[i];
      c.x += c.v * dt;
      if (c.x > W + 90) c.x = -90;
      if (c.x < -90) c.x = W + 90;
      if (i >= shown) continue;
      const len = c.len * (0.25 + L.neon * 0.9);
      g.globalAlpha = 0.35 + 0.6 * Math.max(L.neon, 0.15);
      g.fillStyle = c.red ? '#ff4a55' : '#fff0cc';
      g.fillRect(c.x, y - (c.red ? 3.5 : 7), len, 2.2);
    }
    g.globalAlpha = 1;
  }

  function signs(now: number, dt: number) {
    const L = blend.state;
    if (L.neon < 0.02) return;
    for (const n of neon) {
      if (plates.lights.get(n.b.id) === 'off') continue;
      // One slow dip, never below 55%, at least six seconds apart.
      let dip = 0;
      if (dt) {
        const t = now - n.next;
        if (t > 600) n.next = now + 6000 + Math.random() * 9000;
        else if (t > 0) dip = Math.sin((t / 600) * Math.PI) * 0.45;
      }
      g.globalAlpha = L.neon * (1 - dip);
      const { canvas: art, w, h, pad } = n.art;
      g.drawImage(art, n.b.x + 6 - pad, base - n.b.h + 20 - pad, w + pad * 2, h + pad * 2);
    }
    g.globalAlpha = 1;
  }

  function draw(now: number, dt: number) {
    const s = tuner.get();
    const L = blend.state;
    g.save();
    if (zoom > 1.001) {
      g.translate(W * 0.62, base);
      g.scale(zoom, zoom);
      g.translate(-W * 0.62, -base);
    }
    sky.draw(g, W, base, cityH, lift, L, plates.darkness(), now, dt);
    const A = plates.get(blend.a);
    const B = blend.t > 0 ? plates.get(blend.b) : null;
    const row = (which: 'back' | 'front') => {
      g.drawImage(A[which], 0, base - cityH, W, cityH);
      if (B) {
        g.globalAlpha = blend.t;
        g.drawImage(B[which], 0, base - cityH, W, cityH);
        g.globalAlpha = 1;
      }
    };
    row('back');
    signs(now, dt);
    traffic(dt);
    row('front');
    g.restore();
    g.fillStyle = L.layers[2];
    g.fillRect(0, base - 1, W, H - base + 1);

    if (L.rain > 0.02 && wideAwake()) {
      g.globalAlpha = L.rain * 0.42;
      g.strokeStyle = '#cfe6ee';
      g.lineWidth = 1.1;
      g.beginPath();
      for (const d of rain) {
        d.y += 0.82 * d.k * dt;
        d.x -= 0.1 * dt;
        if (d.y > base) Object.assign(d, { y: -24, x: Math.random() * (W + 60) });
        g.moveTo(d.x, d.y);
        g.lineTo(d.x - 2.4, d.y + 19 * d.k);
      }
      g.stroke();
      g.globalAlpha = 1;
    }
    if (L.fog > 0.01 || L.rain > 0.01) glass.draw(g, base, L.fog, L.rain, dt);

    // The dial's lamp, reflected low in the window.
    const lamp = g.createRadialGradient(W / 2, base + 30, 0, W / 2, base + 30, Math.min(W * 0.5, 460));
    lamp.addColorStop(0, `rgba(255,205,140,${0.07 + s.signal * 0.1 * (1 - L.glow * 0.5)})`);
    lamp.addColorStop(1, 'rgba(255,205,140,0)');
    g.fillStyle = lamp;
    g.fillRect(0, base - 460, W, 470);

    if (s.signal < 0.98) {
      g.globalAlpha = (1 - s.signal) * 0.34;
      g.fillStyle = g.createPattern(noise[dt ? Math.floor((now / 1000) * STATIC_FPS) % 3 : 0], 'repeat')!;
      g.fillRect(0, 0, W, base);
      g.globalAlpha = 1;
    }
  }

  function frame(now: number) {
    raf = requestAnimationFrame(frame);
    const awake = wideAwake();
    const gap = now - last;
    const fps = mode === 'page' ? 30 : TIERS[tier].fps;
    if (awake && last && gap < 1000 / fps - 4) return;
    const dt = last ? Math.min(gap, 60) : 16;
    last = now;

    if (dirty) light();
    const zoomTo = mode === 'page' ? 1.07 : 1;
    if (awake) {
      const k = 1 - Math.exp(-dt / 130);
      base = Math.abs(baseTo - base) < 0.5 ? baseTo : base + (baseTo - base) * k;
      zoom = Math.abs(zoomTo - zoom) < 0.0005 ? zoomTo : zoom + (zoomTo - zoom) * k;
      if (fps === 60 && gap < 250) {
        times.push(gap);
        if (times.length > SAMPLE) times.shift();
        const to = nextTier(tier, times);
        if (to !== tier) {
          tier = to;
          times.length = 0;
          resize(true);
        }
      }
      draw(now, dt);
    } else {
      zoom = zoomTo;
      base = baseTo;
      // A still picture: redraw only when something changed, or while a wiped patch closes.
      if (now - glass.wipedAt < 25_000) {
        glass.refog(gap);
        dirty = true;
      }
      if (!dirty) return;
      draw(now, 0);
    }
    dirty = false;
    if (holder.dataset.drawn === undefined) holder.dataset.drawn = '';
  }

  const start = () => {
    cancelAnimationFrame(raf);
    last = 0;
    times.length = 0;
    if (!document.hidden) raf = requestAnimationFrame(frame);
  };

  tuner.subscribe((s) => {
    blend = blendAt(s.freq);
    dirty = true;
  });
  new ResizeObserver(() => resize()).observe(holder);
  new ResizeObserver(measure).observe(sill);
  addEventListener('resize', measure);
  document.addEventListener('visibilitychange', start);
  still.addEventListener('change', () => (dirty = true));
  document.fonts?.ready.then(() => resize(true));
  resize();
  start();

  return {
    setMode(m) {
      mode = m;
      times.length = 0;
      measure();
    },
    dark: () => [...plates.lights.values()].filter((v) => v === 'off').length,
    tap(x, y, darken = false) {
      if (y > base) return false;
      const b = buildingAt(plates.city, x, y - (base - cityH));
      if (!b) return false;
      const now = plates.lights.get(b.id) ?? 'auto';
      plates.setLights(b, now === 'auto' && !darken && blend.state.lit < 0.5 ? 'on' : now === 'off' ? 'on' : 'off');
      tellLights();
      return true;
    },
    setAllLights(on) {
      plates.setAll(on ? 'auto' : 'off');
      prepare();
      tellLights();
    },
    darkness: () => plates.darkness(),
    wipe(x, y) {
      if (blend.state.fog < 0.1 || y > base) return;
      glass.wipe(x, y, performance.now());
      dirty = true;
    },
    fogAt: (x, y) => glass.fogAt(x, y),
    onLights(fn) {
      listeners.add(fn);
      return () => void listeners.delete(fn);
    },
    relight: light,
  };
}
