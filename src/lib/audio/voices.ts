/** The instruments. Each call builds one note, plays it once and lets it go. */
import type { Voice } from './theme.ts';

/** Where a note goes: the four groups of a station's mix. */
export interface Desk {
  drums: AudioNode;
  low: AudioNode;
  chords: AudioNode;
  tune: AudioNode;
  /** Dips when the kick lands, so the two don't fight. */
  duck: AudioParam;
  noise: AudioBuffer;
}
type Ctx = BaseAudioContext;
const hz = (midi: number) => 440 * 2 ** ((midi - 69) / 12);

function osc(ctx: Ctx, type: OscillatorType, freq: number, cents: number, t: number, end: number, to: AudioNode) {
  const o = ctx.createOscillator();
  o.type = type;
  o.frequency.value = freq;
  o.detune.value = cents;
  o.connect(to);
  o.start(t);
  o.stop(end);
  return o;
}
function filter(ctx: Ctx, type: BiquadFilterType, f: number, q: number, to: AudioNode) {
  const n = ctx.createBiquadFilter();
  n.type = type;
  n.frequency.value = f;
  n.Q.value = q;
  n.connect(to);
  return n;
}
function gain(ctx: Ctx, v: number, to: AudioNode) {
  const g = ctx.createGain();
  g.gain.value = v;
  g.connect(to);
  return g;
}
/** Rise, hold, fall. Never starts or ends on a jump, so nothing clicks. */
function shape(p: AudioParam, t: number, peak: number, attack: number, hold: number, fall: number) {
  p.setValueAtTime(0, t);
  p.linearRampToValueAtTime(peak, t + attack);
  p.setValueAtTime(peak, t + Math.max(attack, hold));
  p.setTargetAtTime(0, t + Math.max(attack, hold), fall / 4);
  return t + Math.max(attack, hold) + fall * 1.6;
}
function hiss(ctx: Ctx, d: Desk, t: number, end: number, to: AudioNode) {
  const s = ctx.createBufferSource();
  s.buffer = d.noise;
  s.loop = true;
  s.connect(to);
  s.start(t, (t * 7.3) % 1.5);
  s.stop(end);
}
/** One wave bending another: electric piano and bells. */
function fm(ctx: Ctx, f: number, ratio: number, index: number, fade: number, t: number, end: number, to: AudioNode) {
  const carrier = osc(ctx, 'sine', f, 0, t, end, to);
  const depth = ctx.createGain();
  depth.gain.setValueAtTime(f * index, t);
  depth.gain.setTargetAtTime(f * index * 0.06, t, fade);
  depth.connect(carrier.frequency);
  osc(ctx, 'sine', f * ratio, 0, t, end, depth);
}

const PLAY: Record<Voice, (ctx: Ctx, d: Desk, t: number, dur: number, midi: number, vel: number) => void> = {
  pad(ctx, d, t, dur, midi, vel) {
    const amp = gain(ctx, 0, d.chords);
    const end = shape(amp.gain, t, vel * 0.075, 0.5, dur, 1.3);
    const lp = filter(ctx, 'lowpass', 700, 0.4, amp);
    lp.frequency.setValueAtTime(850, t);
    lp.frequency.linearRampToValueAtTime(3000, t + dur * 0.55);
    lp.frequency.linearRampToValueAtTime(1300, t + dur);
    for (const [cents, side] of [[-9, -0.95], [0, 0], [8, 0.95]]) {
      const pan = ctx.createStereoPanner();
      pan.pan.value = side;
      pan.connect(lp);
      osc(ctx, 'sawtooth', hz(midi), cents, t, end, pan);
    }
  },
  bass(ctx, d, t, dur, midi, vel) {
    const amp = gain(ctx, 0, d.low);
    const end = shape(amp.gain, t, vel * 0.34, 0.012, dur * 0.86, 0.09);
    const lp = filter(ctx, 'lowpass', 300, 1.2, amp);
    lp.frequency.setValueAtTime(900, t);
    lp.frequency.setTargetAtTime(260, t, 0.09);
    osc(ctx, 'sawtooth', hz(midi), 0, t, end, gain(ctx, 0.5, lp));
    osc(ctx, 'triangle', hz(midi), 3, t, end, gain(ctx, 0.75, lp));
  },
  lead(ctx, d, t, dur, midi, vel) {
    const amp = gain(ctx, 0, d.tune);
    const end = shape(amp.gain, t, vel * 0.17, 0.035, dur * 0.92, 0.3);
    const lp = filter(ctx, 'lowpass', 2600, 0.6, amp);
    const a = osc(ctx, 'triangle', hz(midi), -4, t, end, lp);
    const b = osc(ctx, 'sawtooth', hz(midi), 5, t, end, gain(ctx, 0.34, lp));
    sway(ctx, t, end, dur, [a, b]);
  },
  bright(ctx, d, t, dur, midi, vel) {
    const amp = gain(ctx, 0, d.tune);
    const end = shape(amp.gain, t, vel * 0.105, 0.016, dur * 0.9, 0.26);
    const lp = filter(ctx, 'lowpass', 2600, 1.4, amp);
    lp.frequency.setValueAtTime(4600, t);
    lp.frequency.setTargetAtTime(2200, t, 0.18);
    const a = osc(ctx, 'sawtooth', hz(midi), -7, t, end, lp);
    const b = osc(ctx, 'sawtooth', hz(midi), 7, t, end, lp);
    const c = osc(ctx, 'square', hz(midi - 12), 0, t, end, gain(ctx, 0.35, lp));
    sway(ctx, t, end, dur, [a, b, c]);
  },
  arp(ctx, d, t, dur, midi, vel) {
    // Alternate notes lean left and right.
    const pan = ctx.createStereoPanner();
    pan.pan.value = midi % 2 ? 0.5 : -0.5;
    pan.connect(d.tune);
    const amp = gain(ctx, 0, pan);
    const end = shape(amp.gain, t, vel * 0.12, 0.005, 0.03, 0.34);
    const lp = filter(ctx, 'lowpass', 1200, 3, amp);
    lp.frequency.setValueAtTime(3400, t);
    lp.frequency.setTargetAtTime(700, t, 0.07);
    osc(ctx, 'sawtooth', hz(midi), 0, t, end, lp);
    osc(ctx, 'square', hz(midi), 6, t, end, gain(ctx, 0.4, lp));
  },
  keys(ctx, d, t, dur, midi, vel) {
    // Low notes to the left, high to the right, like sitting at the instrument.
    const pan = ctx.createStereoPanner();
    pan.pan.value = Math.max(-0.6, Math.min(0.6, (midi - 62) / 14));
    pan.connect(d.chords);
    const amp = gain(ctx, 0, pan);
    amp.gain.setValueAtTime(0, t);
    amp.gain.linearRampToValueAtTime(vel * 0.15, t + 0.006);
    amp.gain.setTargetAtTime(vel * 0.05, t + 0.01, 0.5);
    amp.gain.setTargetAtTime(0, t + dur, 0.12);
    const end = t + dur + 0.9;
    fm(ctx, hz(midi), 1, 1.7 * vel + 0.4, 0.55, t, end, amp);
    fm(ctx, hz(midi), 14, 0.4 * vel, 0.04, t, t + 0.3, gain(ctx, 0.26, amp));
  },
  bell(ctx, d, t, _dur, midi, vel) {
    const amp = gain(ctx, 0, d.tune);
    const end = shape(amp.gain, t, vel * 0.13, 0.004, 0.01, 2.6);
    fm(ctx, hz(midi), 3.5, 0.9, 0.5, t, end, amp);
  },
  kick(ctx, d, t, _dur, _midi, vel) {
    const amp = gain(ctx, 0, d.drums);
    const end = shape(amp.gain, t, vel * 0.62, 0.003, 0.03, 0.34);
    const o = osc(ctx, 'sine', 50, 0, t, end, amp);
    o.frequency.setValueAtTime(165, t);
    o.frequency.exponentialRampToValueAtTime(49, t + 0.09);
    d.duck.cancelScheduledValues(t);
    d.duck.setTargetAtTime(1 - vel * 0.42, t, 0.008);
    d.duck.setTargetAtTime(1, t + 0.07, 0.1);
  },
  /** Full for a moment, then shut: the gated sound. */
  snare(ctx, d, t, _dur, _midi, vel) {
    const amp = gain(ctx, 0, d.drums);
    const end = shape(amp.gain, t, vel * 0.3, 0.002, 0.15, 0.05);
    const bp = filter(ctx, 'bandpass', 1900, 0.5, amp);
    hiss(ctx, d, t, end, bp);
    const body = gain(ctx, 0, d.drums);
    const o = osc(ctx, 'triangle', 190, 0, t, shape(body.gain, t, vel * 0.26, 0.002, 0.02, 0.14), body);
    o.frequency.setValueAtTime(240, t);
    o.frequency.exponentialRampToValueAtTime(180, t + 0.05);
  },
  brush(ctx, d, t, _dur, _midi, vel) {
    const amp = gain(ctx, 0, d.drums);
    const end = shape(amp.gain, t, vel * 0.2, 0.008, 0.02, 0.2);
    hiss(ctx, d, t, end, filter(ctx, 'bandpass', 2600, 0.7, amp));
  },
  hat(ctx, d, t, _dur, _midi, vel) {
    const amp = gain(ctx, 0, d.drums);
    const end = shape(amp.gain, t, vel * 0.24, 0.002, 0.008, 0.07);
    hiss(ctx, d, t, end, filter(ctx, 'highpass', 7600, 0.7, amp));
  },
};

/** Vibrato that arrives late, the way a player would add it. */
function sway(ctx: Ctx, t: number, end: number, dur: number, to: OscillatorNode[]) {
  if (dur < 0.5) return;
  const depth = ctx.createGain();
  depth.gain.setValueAtTime(0, t + 0.25);
  depth.gain.linearRampToValueAtTime(7, t + 0.7);
  for (const o of to) depth.connect(o.detune);
  osc(ctx, 'sine', 5.1, 0, t, end, depth);
}

export const play = (ctx: Ctx, desk: Desk, voice: Voice, t: number, dur: number, midi: number, vel: number) =>
  PLAY[voice](ctx, desk, t, dur, midi, vel);
