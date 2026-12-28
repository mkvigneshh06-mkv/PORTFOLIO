import type { Station } from './stations.ts';
import { clampFreq, driftTarget, strongest } from './tuning.ts';

export type Input = 'scroll' | 'dial' | 'knob' | 'preset' | 'key' | 'route' | 'drift';

export interface TunerState {
  freq: number;
  station: Station | null;
  signal: number;
  input: Input;
}

/** The outside world, passed in so tests can run it on a clock of their own. */
export interface TunerEnv {
  reducedMotion(): boolean;
  now(): number;
  raf(cb: (t: number) => void): number;
  caf(id: number): void;
  later(cb: () => void, ms: number): () => void;
}

export interface Tuner {
  get(): TunerState;
  set(f: number, input: Input): void;
  /** Turn smoothly to `f`. Instant with reduced motion. */
  glideTo(f: number, input: Input): void;
  /** A pointer is down: don't drift. */
  hold(): void;
  /** The pointer is up: settle into a station. */
  release(): void;
  /** Cancel any glide or drift in progress. */
  stop(): void;
  subscribe(fn: (s: TunerState) => void): () => void;
}

const IDLE = { scroll: 650, key: 1500 } as const;

export function createTuner(env: TunerEnv, start = 88): Tuner {
  let state: TunerState = { freq: start, ...strongest(start), input: 'route' };
  const listeners = new Set<(s: TunerState) => void>();
  let frame: number | null = null;
  let cancelDrift: (() => void) | null = null;
  let held = false;

  function stop() {
    if (frame !== null) env.caf(frame);
    frame = null;
    cancelDrift?.();
    cancelDrift = null;
  }

  function write(f: number, input: Input) {
    const freq = clampFreq(f);
    if (freq === state.freq) return;
    state = { freq, ...strongest(freq), input };
    for (const fn of listeners) fn(state);
  }

  function settle() {
    const target = driftTarget(state.freq);
    if (target !== state.freq) glide(target, 'drift');
  }

  /** Scrolling settles into a station fully. Keys only leave static, so slow presses can escape. */
  function driftLater(input: Input) {
    if (held || (input !== 'scroll' && input !== 'key')) return;
    if (input === 'scroll' ? state.signal > 0.98 : state.signal > 0) return;
    cancelDrift = env.later(settle, IDLE[input]);
  }

  function glide(f: number, input: Input) {
    stop();
    const from = state.freq;
    const to = clampFreq(f);
    if (env.reducedMotion()) return write(to, input);
    const t0 = env.now();
    const span = Math.min(900, 260 + Math.abs(to - from) * 48);
    const step = (t: number) => {
      const p = Math.min(1, Math.max(0, (t - t0) / span));
      frame = p < 1 ? env.raf(step) : null;
      write(p < 1 ? from + (to - from) * (1 - (1 - p) ** 3) : to, input);
    };
    frame = env.raf(step);
  }

  return {
    get: () => state,
    set(f, input) {
      stop();
      write(f, input);
      driftLater(input);
    },
    glideTo: glide,
    hold() {
      held = true;
      stop();
    },
    release() {
      held = false;
      settle();
    },
    stop,
    subscribe(fn) {
      listeners.add(fn);
      fn(state);
      return () => void listeners.delete(fn);
    },
  };
}
