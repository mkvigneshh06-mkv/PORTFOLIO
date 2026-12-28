type Ctx = CanvasRenderingContext2D;
const TAU = Math.PI * 2;
/**
 * Each step moves the glass a tenth of the way back to its usual fog, so a clear patch closes in about 20 seconds.
 * Smaller steps would round to nothing near the end and never quite finish.
 */
const REFOG = { every: 500, by: 0.1 };
const SCALE = 0.5;

interface Drop { x: number; y: number; r: number; v: number }

/** The window pane at 3 am: fog you can wipe, and drops that hold a small upside-down city. */
export class Glass {
  private fog = document.createElement('canvas').getContext('2d')!;
  private full = document.createElement('canvas').getContext('2d')!;
  private thumb = document.createElement('canvas').getContext('2d')!;
  private bead = document.createElement('canvas').getContext('2d')!;
  private drops: Drop[] = [];
  private runners: Drop[] = [];
  private owed = 0;
  private lastWipe: { x: number; y: number; t: number } | null = null;
  private W = 0;
  private H = 0;
  private age = 99;
  /** When someone last wiped, so a still picture knows to keep refogging. */
  wipedAt = -Infinity;

  constructor() {
    this.thumb.canvas.width = 96;
    this.thumb.canvas.height = 64;
    this.bead.canvas.width = 48;
    this.bead.canvas.height = 56;
  }

  resize(W: number, H: number, count: number) {
    if (W !== this.W || H !== this.H) {
      [this.W, this.H] = [W, H];
      for (const g of [this.fog, this.full]) {
        g.canvas.width = Math.ceil(W * SCALE);
        g.canvas.height = Math.ceil(H * SCALE);
      }
      const g = this.full;
      const [w, h] = [g.canvas.width, g.canvas.height];
      const mist = g.createLinearGradient(0, 0, 0, h);
      mist.addColorStop(0, 'rgba(176,205,210,.5)');
      mist.addColorStop(0.45, 'rgba(176,205,210,.72)');
      mist.addColorStop(1, 'rgba(190,214,218,1)');
      g.fillStyle = mist;
      g.fillRect(0, 0, w, h);
      // Uneven patches, so it reads as breath on glass and not a flat tint.
      g.globalCompositeOperation = 'destination-out';
      for (let i = 0; i < 26; i++) {
        const [x, y, r] = [Math.random() * w, Math.random() * h, (0.08 + Math.random() * 0.2) * Math.max(w, h)];
        const patch = g.createRadialGradient(x, y, 0, x, y, r);
        patch.addColorStop(0, 'rgba(0,0,0,.2)');
        patch.addColorStop(1, 'rgba(0,0,0,0)');
        g.fillStyle = patch;
        g.fillRect(x - r, y - r, r * 2, r * 2);
      }
      g.globalCompositeOperation = 'source-over';
      this.fog.drawImage(g.canvas, 0, 0);
    }
    const make = (v: number): Drop => ({ x: Math.random() * W, y: Math.random() * H, r: 2 + Math.random() ** 2.4 * 7, v });
    this.drops = Array.from({ length: count }, () => make(0));
    this.runners = Array.from({ length: Math.round(count / 9) }, () => ({ ...make(1), r: 5 + Math.random() * 3.5 }));
  }

  private rub(x: number, y: number, r: number, strength = 1) {
    const g = this.fog;
    g.globalCompositeOperation = 'destination-out';
    const brush = g.createRadialGradient(x * SCALE, y * SCALE, 0, x * SCALE, y * SCALE, r * SCALE);
    brush.addColorStop(0, `rgba(0,0,0,${strength})`);
    brush.addColorStop(0.7, `rgba(0,0,0,${strength * 0.85})`);
    brush.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = brush;
    g.fillRect((x - r) * SCALE, (y - r) * SCALE, r * 2 * SCALE, r * 2 * SCALE);
    g.globalCompositeOperation = 'source-over';
  }

  /** Wipes a stroke from the last touched point to this one. */
  wipe(x: number, y: number, now: number) {
    const from = this.lastWipe && now - this.lastWipe.t < 120 ? this.lastWipe : { x, y };
    const steps = Math.max(1, Math.ceil(Math.hypot(x - from.x, y - from.y) / 12));
    for (let i = 1; i <= steps; i++) this.rub(from.x + ((x - from.x) * i) / steps, from.y + ((y - from.y) * i) / steps, 40);
    this.lastWipe = { x, y, t: now };
    this.wipedAt = now;
  }

  /** How foggy the glass is at a point, 0 to 1. */
  fogAt(x: number, y: number): number {
    return this.fog.getImageData(x * SCALE, y * SCALE, 1, 1).data[3] / 255;
  }

  refog(ms: number) {
    this.owed += ms;
    for (; this.owed >= REFOG.every; this.owed -= REFOG.every) {
      const g = this.fog;
      g.globalAlpha = REFOG.by;
      g.globalCompositeOperation = 'destination-out';
      g.fillStyle = '#000';
      g.fillRect(0, 0, g.canvas.width, g.canvas.height);
      g.globalCompositeOperation = 'lighter';
      g.drawImage(this.full.canvas, 0, 0);
      g.globalCompositeOperation = 'source-over';
      g.globalAlpha = 1;
    }
  }

  private paintBead(scene: HTMLCanvasElement) {
    const t = this.thumb;
    t.setTransform(1, 0, 0, -1, 0, 64);
    t.drawImage(scene, 0, 0, scene.width, scene.height * 0.8, 0, 0, 96, 64);
    const g = this.bead;
    g.clearRect(0, 0, 48, 56);
    g.save();
    g.beginPath();
    g.moveTo(24, 3);
    g.bezierCurveTo(36, 12, 45, 22, 45, 33);
    g.arc(24, 33, 21, 0, Math.PI);
    g.bezierCurveTo(3, 22, 12, 12, 24, 3);
    g.clip();
    g.drawImage(t.canvas, 0, 0, 48, 56);
    const depth = g.createRadialGradient(24, 26, 6, 24, 30, 28);
    depth.addColorStop(0, 'rgba(255,255,255,.12)');
    depth.addColorStop(0.7, 'rgba(4,18,28,.12)');
    depth.addColorStop(1, 'rgba(4,18,28,.72)');
    g.fillStyle = depth;
    g.fillRect(0, 0, 48, 56);
    g.fillStyle = 'rgba(255,255,255,.85)';
    g.beginPath();
    g.ellipse(17, 21, 3.4, 5.4, 0.5, 0, TAU);
    g.fill();
    g.restore();
  }

  draw(g: Ctx, base: number, fog: number, rain: number, dt: number) {
    if (dt) this.refog(dt);
    if (fog > 0.01) {
      g.globalAlpha = fog * 0.42;
      g.drawImage(this.fog.canvas, 0, 0, this.W, this.H);
    }
    if (rain > 0.02 && this.drops.length) {
      if (++this.age > 14) {
        this.age = 0;
        this.paintBead(g.canvas);
      }
      g.globalAlpha = rain;
      const put = (d: Drop) => g.drawImage(this.bead.canvas, d.x - d.r, d.y - d.r * 1.2, d.r * 2, d.r * 2.35);
      for (const d of this.drops) if (d.y < base) put(d);
      for (const d of this.runners) {
        if (dt) {
          // Runners stick, then slip.
          d.v += (Math.random() - 0.48) * 0.04 * (dt / 16);
          d.v = Math.min(2.4, Math.max(0.05, d.v));
          d.y += d.v * (dt / 16);
          d.x += Math.sin(d.y / 23) * 0.12;
          this.rub(d.x, d.y - d.r * 0.6, d.r * 0.8, 0.12);
          if (d.y > base + 10) Object.assign(d, { x: Math.random() * this.W, y: -12, v: 0.4 });
        }
        put(d);
      }
    }
    g.globalAlpha = 1;
  }
}
