/** The live player. One of these exists at most, made on the first click of the sound switch. */
import { blendAt } from '../scene/blend.ts';
import type { TunerState } from '../tuning/tuner.ts';
import { createMixer, type Channel, type Mixer } from './mixer.ts';
import { arrangement, BEAT, beatNote, isDrum, STEPS, type Arrangement, type NoteEvent } from './theme.ts';
import { play } from './voices.ts';

export interface AudioEngine {
  enable(): Promise<boolean>;
  disable(): Promise<void>;
  follow(s: TunerState): void;
  /** The Night Shift's beat: four rows of sixteen, or null for none. */
  setPattern(p: boolean[][] | null): void;
  /** Which sixteenth is sounding, for the sequencer's light. */
  step(): number;
  state(): 'off' | 'on' | 'blocked';
}

/** Scheduled this far ahead, so a busy moment on the page can't be heard. */
const AHEAD = 0.4;
const EVERY = 60;
export function createEngine(onChange: () => void): AudioEngine {
  let ctx: AudioContext | null = null;
  let mix: Mixer;
  let on = false;
  let blocked = false;
  let timer = 0;
  let tuned: TunerState | null = null;
  let id: string | null = null;
  let song: Arrangement = arrangement('about');
  let channel: Channel | null = null;
  /** The visitor's last word, which can come before the browser is ready to play. */
  let wanted = false;
  let pattern: boolean[][] | null = null;
  let caught = true;

  // Where the music has got to: which sixteenth comes next, and when.
  let pos = 0;
  let time = 0;
  let bpm = song.bpm;
  let ahead: { pos: number; time: number; bpm: number }[] = [];

  const sixteenth = () => 60 / bpm / 4;
  const heard = (e: NoteEvent) => e.pass === undefined || e.pass === Math.floor(pos / STEPS) % 2;

  function sound(e: NoteEvent, steps: number) {
    play(ctx!, channel!, e.voice, time, steps * sixteenth(), e.midi, e.vel);
  }
  function playStep() {
    if (!channel) return;
    const at = pos % STEPS;
    for (const e of song.events) if (e.bar * 16 + e.step === at && heard(e)) sound(e, e.len);
    if (pattern && id === 'night-shift')
      BEAT.forEach((r, i) => {
        if (pattern![i][pos % 16]) play(ctx!, channel!, r.voice, time, sixteenth() * 1.6, beatNote(r.voice, at >> 4, pos % 16), r.vel);
      });
  }
  function tick() {
    if (!ctx || ctx.state !== 'running') return;
    if (time < ctx.currentTime) time = ctx.currentTime + 0.05;
    while (time < ctx.currentTime + AHEAD) {
      if (pos % 16 === 0) bpm = song.bpm;
      ahead.push({ pos, time, bpm });
      playStep();
      time += sixteenth();
      pos++;
    }
    ahead = ahead.filter((a) => a.time > ctx!.currentTime - 0.5);
  }

  /** Hand over to another station at the same place in the theme. */
  function change(to: string | null) {
    id = to;
    channel?.fadeOut(ctx!.currentTime);
    channel = null;
    if (!to) return;
    song = arrangement(to);
    channel = mix.channel(song);
    const next = ahead.find((a) => a.time > ctx!.currentTime + 0.03);
    if (next) {
      ({ pos, time, bpm } = next);
      ahead = ahead.filter((a) => a.time < time);
    }
    // Long notes that began before we arrived.
    const at = pos % STEPS;
    for (const e of song.events) {
      const from = e.bar * 16 + e.step;
      if (from < at && from + e.len - at > 2 && !isDrum(e.voice) && heard(e)) sound(e, from + e.len - at);
    }
  }

  function apply(s: TunerState) {
    const now = ctx!.currentTime;
    const to = s.station?.id ?? null;
    if (to !== id) change(to);
    channel?.level(s.signal, now);
    mix.air(s.signal, s.station ? s.freq - s.station.f : 2, now);
    mix.rain(blendAt(s.freq).state.rain, now);
    if (s.signal > 0.98 && !caught && s.input !== 'route') mix.click(now);
    caught = s.signal > 0.98;
  }

  const running = () => ctx?.state === 'running';
  function begin() {
    on = true;
    blocked = false;
    mix.master.cancelScheduledValues(ctx!.currentTime);
    mix.master.setTargetAtTime(1, ctx!.currentTime, 0.35);
    if (tuned) apply(tuned);
    tick();
    clearInterval(timer);
    timer = window.setInterval(tick, EVERY);
  }
  /** A speaker can take seconds to wake up. If the visitor still wants sound by then, start. */
  function onState() {
    if (running() && wanted && !on) begin();
    onChange();
  }
  function onHidden() {
    if (!ctx || !on) return;
    // Leaving the page also counts as hiding it, and the browser may refuse mid-way. That's fine.
    (document.hidden ? ctx.suspend() : ctx.resume()).catch(() => {});
  }

  return {
    async enable() {
      if (!window.AudioContext) return false;
      wanted = true;
      if (!ctx) {
        ctx = new AudioContext({ latencyHint: 'playback' });
        mix = createMixer(ctx);
        mix.master.value = 0;
        ctx.addEventListener('statechange', onState);
        document.addEventListener('visibilitychange', onHidden);
      }
      // A blocked browser leaves resume() waiting forever, so don't wait on it alone.
      await Promise.race([ctx.resume(), new Promise((r) => setTimeout(r, 2500))]);
      if (!wanted) return false;
      if (running()) begin();
      else {
        on = false;
        blocked = true;
      }
      onChange();
      return on;
    },
    async disable() {
      wanted = false;
      if (!ctx || !on) return;
      on = false;
      onChange();
      mix.master.cancelScheduledValues(ctx.currentTime);
      mix.master.setTargetAtTime(0, ctx.currentTime, 0.08);
      await new Promise((r) => setTimeout(r, 450));
      if (on) return;
      clearInterval(timer);
      await ctx.suspend();
    },
    follow(s) {
      tuned = s;
      if (ctx && on) apply(s);
    },
    setPattern(p) {
      pattern = p;
    },
    step() {
      if (!running() || !on) return -1;
      const now = ahead.filter((a) => a.time <= ctx!.currentTime).at(-1);
      return now ? now.pos % 16 : -1;
    },
    // The device can stop the sound by itself, for a phone call say. A hidden tab is only resting.
    state: () => (on && (running() || document.hidden) ? 'on' : blocked ? 'blocked' : 'off'),
  };
}
