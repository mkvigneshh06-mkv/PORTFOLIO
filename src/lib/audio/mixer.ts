/**
 * The signal path, the same live and in the offline renders:
 * instruments > group levels > station filter > saturation > master > limiter, with a shared short reverb.
 */
import type { Arrangement } from './theme.ts';
import type { Desk } from './voices.ts';

/** Nothing leaves louder than this: -1 dBFS. */
const CEILING = 10 ** (-1 / 20);

function random(seed: number) {
  let s = seed >>> 0;
  return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 2 ** 31) - 1;
}

function noiseBuffer(ctx: BaseAudioContext) {
  const b = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const r = random(7);
  const d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = r();
  return b;
}
/** A small room, made from noise that dies away and darkens. */
function roomBuffer(ctx: BaseAudioContext, seconds = 1.9) {
  const n = Math.floor(ctx.sampleRate * seconds);
  const b = ctx.createBuffer(2, n, ctx.sampleRate);
  for (let c = 0; c < 2; c++) {
    const r = random(31 + c * 57);
    const d = b.getChannelData(c);
    let low = 0;
    for (let i = 0; i < n; i++) {
      const p = i / n;
      low += (r() - low) * (0.55 - 0.45 * p);
      d[i] = low * (1 - p) ** 2.6 * Math.min(1, i / 400);
    }
  }
  return b;
}
/** Steady hush with separate drops in it. */
function rainBuffer(ctx: BaseAudioContext) {
  const n = ctx.sampleRate * 5;
  const b = ctx.createBuffer(2, n, ctx.sampleRate);
  for (let c = 0; c < 2; c++) {
    const r = random(211 + c * 91);
    const d = b.getChannelData(c);
    let low = 0;
    for (let i = 0; i < n; i++) d[i] = (low += (r() - low) * 0.22) * 0.5;
    for (let k = 0; k < 170; k++) {
      const at = Math.floor(((r() + 1) / 2) * (n - 1600));
      const f = 1400 + (r() + 1) * 1700;
      const loud = ((r() + 1) / 2) ** 3 * 0.5;
      for (let i = 0; i < 1500; i++) d[at + i] += Math.sin((i / ctx.sampleRate) * Math.PI * 2 * f) * Math.exp(-i / 190) * loud * Math.min(1, i / 30);
    }
    // Fold the end into the start so the loop has no seam.
    const seam = 6000;
    for (let i = 0; i < seam; i++) d[i] = d[i] * (i / seam) + d[n - seam + i] * (1 - i / seam);
  }
  return b;
}
const curve = (fn: (x: number) => number) => Float32Array.from({ length: 2049 }, (_, i) => fn(i / 1024 - 1));

export interface Channel extends Desk {
  /** 0 silent, 1 tuned in. Also opens the filter. */
  level(signal: number, at: number): void;
  fadeOut(at: number): void;
}
export interface Mixer {
  channel(a: Arrangement): Channel;
  /** Static between stations. `near` is the signal, `whistle` how far off the station is, in MHz. */
  air(near: number, whistle: number, at: number): void;
  rain(amount: number, at: number): void;
  click(at: number): void;
  master: AudioParam;
}

export function createMixer(ctx: BaseAudioContext): Mixer {
  const node = {
    gain(v: number, to: AudioNode) {
      const g = ctx.createGain();
      g.gain.value = v;
      g.connect(to);
      return g;
    },
    filter(type: BiquadFilterType, f: number, q: number, to: AudioNode) {
      const n = ctx.createBiquadFilter();
      n.type = type;
      n.frequency.value = f;
      n.Q.value = q;
      n.connect(to);
      return n;
    },
    loop(buffer: AudioBuffer, to: AudioNode) {
      const s = ctx.createBufferSource();
      s.buffer = buffer;
      s.loop = true;
      s.connect(to);
      s.start();
    },
  };

  // Last in line: a rounded ceiling that no peak can pass.
  const ceiling = ctx.createWaveShaper();
  ceiling.curve = curve((x) => CEILING * (Math.abs(x) < 0.7 ? x : Math.sign(x) * (0.7 + 0.29 * Math.tanh((Math.abs(x) - 0.7) / 0.29))));
  ceiling.connect(ctx.destination);
  const limiter = ctx.createDynamicsCompressor();
  limiter.threshold.value = -9;
  limiter.knee.value = 4;
  limiter.ratio.value = 14;
  limiter.attack.value = 0.003;
  limiter.release.value = 0.16;
  limiter.connect(ceiling);
  const master = node.gain(1, limiter);
  const rumble = node.filter('highpass', 38, 0.7, master);
  const warmth = ctx.createWaveShaper();
  warmth.curve = curve((x) => Math.tanh(x * 1.5) / Math.tanh(1.5));
  warmth.oversample = '2x';
  warmth.connect(rumble);
  const room = ctx.createConvolver();
  room.buffer = roomBuffer(ctx);
  room.connect(node.gain(0.62, rumble));

  const noise = noiseBuffer(ctx);
  const airGain = node.gain(0, master);
  node.loop(noise, node.filter('highpass', 500, 0.5, node.filter('bandpass', 1900, 0.35, airGain)));
  const whistleGain = node.gain(0, master);
  const whistler = ctx.createOscillator();
  whistler.connect(whistleGain);
  whistler.start();
  const rainGain = node.gain(0, master);
  node.loop(rainBuffer(ctx), node.filter('highpass', 260, 0.5, rainGain));

  return {
    master: master.gain,
    channel(a) {
      const out = node.gain(0, warmth);
      const send = node.gain(0, room);
      const tone = node.filter('lowpass', a.cutoff, 0.5, out);
      tone.connect(send);
      const trim = node.gain(a.trim * 0.5, tone);
      const duck = node.gain(1, trim);
      const echo = ctx.createDelay(1);
      echo.delayTime.value = (60 / a.bpm) * 0.75;
      const again = node.gain(0.3, node.filter('lowpass', 2100, 0.4, echo));
      echo.connect(again);
      const tune = node.gain(1.35, trim);
      tune.connect(node.gain(0.26, echo));
      const aside = ctx.createStereoPanner();
      aside.pan.value = 0.55;
      echo.connect(aside).connect(duck);
      return {
        drums: node.gain(0.72, trim),
        low: node.gain(0.46, duck),
        chords: node.gain(1.15, duck),
        tune,
        duck: duck.gain,
        noise,
        level(signal, at) {
          out.gain.setTargetAtTime(signal, at, 0.05);
          send.gain.setTargetAtTime(signal * 0.34, at, 0.05);
          tone.frequency.setTargetAtTime(Math.max(300, a.cutoff * signal ** 1.5), at, 0.06);
        },
        fadeOut(at) {
          out.gain.setTargetAtTime(0, at, 0.07);
          send.gain.setTargetAtTime(0, at, 0.07);
          setTimeout(() => {
            for (const n of [out, send]) n.disconnect();
          }, 900);
        },
      };
    },
    air(near, whistle, at) {
      airGain.gain.setTargetAtTime((1 - near) ** 1.4 * 0.05, at, 0.04);
      // The old-radio whistle: only while a station is close but not caught.
      whistleGain.gain.setTargetAtTime(near > 0 && near < 0.9 ? Math.sin(near * Math.PI) * 0.006 : 0, at, 0.05);
      whistler.frequency.setTargetAtTime(180 + Math.min(2.4, Math.abs(whistle)) * 900, at, 0.03);
    },
    rain(amount, at) {
      rainGain.gain.setTargetAtTime(amount * 0.13, at, 0.4);
    },
    click(at) {
      const g = node.gain(0, master);
      g.gain.setValueAtTime(0.1, at);
      g.gain.setTargetAtTime(0, at, 0.007);
      const s = ctx.createBufferSource();
      s.buffer = noise;
      s.connect(node.filter('bandpass', 1500, 2.5, g));
      s.start(at);
      s.stop(at + 0.06);
    },
  };
}
