import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createTuner, type TunerEnv } from '../../src/lib/tuning/tuner.ts';

/** A clock the test moves by hand. Runs frames every 16ms and timers when due. */
function clock(reduced = false) {
  let t = 0;
  let id = 0;
  const frames = new Map<number, (t: number) => void>();
  const timers = new Map<number, { at: number; cb: () => void }>();
  const env: TunerEnv = {
    reducedMotion: () => reduced,
    now: () => t,
    raf: (cb) => (frames.set(++id, cb), id),
    caf: (i) => void frames.delete(i),
    later: (cb, ms) => {
      const i = ++id;
      timers.set(i, { at: t + ms, cb });
      return () => void timers.delete(i);
    },
  };
  const run = (ms: number) => {
    for (const end = t + ms; t < end; ) {
      t += 16;
      for (const [i, cb] of [...frames]) (frames.delete(i), cb(t));
      for (const [i, x] of [...timers]) if (x.at <= t) (timers.delete(i), x.cb());
    }
  };
  return { env, run, idle: () => frames.size === 0 && timers.size === 0 };
}

test('listeners hear each change once and can stop listening', () => {
  const { env } = clock();
  const tuner = createTuner(env);
  const heard: number[] = [];
  const stop = tuner.subscribe((s) => heard.push(s.freq));
  heard.length = 0;
  tuner.set(92.5, 'dial');
  tuner.set(92.5, 'dial');
  stop();
  tuner.set(97.3, 'dial');
  assert.deepEqual(heard, [92.5]);
});

test('a glide arrives exactly on the station', () => {
  const { env, run } = clock();
  const tuner = createTuner(env);
  tuner.glideTo(105.9, 'preset');
  run(200);
  assert.ok(tuner.get().freq > 88 && tuner.get().freq < 105.9);
  run(1500);
  assert.equal(tuner.get().freq, 105.9);
  assert.equal(tuner.get().station!.id, 'contact');
});

test('a new input takes over from a glide', () => {
  const { env, run } = clock();
  const tuner = createTuner(env);
  tuner.glideTo(105.9, 'preset');
  run(100);
  tuner.set(92.5, 'dial');
  run(3000);
  assert.equal(tuner.get().freq, 92.5);
});

test('with reduced motion a glide is one jump', () => {
  const { env, idle } = clock(true);
  const tuner = createTuner(env);
  const heard: number[] = [];
  tuner.subscribe((s) => heard.push(s.freq));
  heard.length = 0;
  tuner.glideTo(101.1, 'preset');
  assert.deepEqual(heard, [101.1]);
  assert.ok(idle());
});

test('slow arrow presses are not pulled back while a station is audible', () => {
  const { env, run } = clock();
  const tuner = createTuner(env);
  tuner.set(88.1, 'key');
  run(10_000);
  assert.equal(tuner.get().freq, 88.1);
});

test('stopping in static carries on to the next station', () => {
  const { env, run } = clock();
  const tuner = createTuner(env);
  tuner.set(89.6, 'key');
  run(1200);
  assert.equal(tuner.get().freq, 89.6);
  run(3000);
  assert.equal(tuner.get().freq, 92.5);
});

test('scrolling to the edge of a station settles into it', () => {
  const { env, run } = clock();
  const tuner = createTuner(env);
  tuner.set(96.4, 'scroll');
  run(3000);
  assert.equal(tuner.get().freq, 97.3);
});

test('a held pointer never drifts, and letting go settles', () => {
  const { env, run } = clock();
  const tuner = createTuner(env);
  tuner.hold();
  tuner.set(95.8, 'dial');
  run(8000);
  assert.equal(tuner.get().freq, 95.8);
  tuner.release();
  run(3000);
  assert.equal(tuner.get().freq, 97.3);
});

test('stop() cancels anything pending, for leaving the page', () => {
  const { env, run, idle } = clock();
  const tuner = createTuner(env);
  tuner.set(89.6, 'scroll');
  tuner.stop();
  assert.ok(idle());
  run(5000);
  assert.equal(tuner.get().freq, 89.6);
});

test('slow, small scrolls always get somewhere, in both directions', () => {
  for (const [from, by, to] of [[88, 0.35, 105.9], [105.9, -0.35, 88]] as const) {
    const { env, run } = clock();
    const tuner = createTuner(env, from);
    let last: number = from;
    for (let i = 0; i < 80 && Math.abs(tuner.get().freq - to) > 0.2; i++) {
      tuner.set(tuner.get().freq + by, 'scroll');
      run(1800);
      assert.ok((tuner.get().freq - last) * Math.sign(by) > 0, `went backwards at ${last}`);
      last = tuner.get().freq;
    }
    assert.ok(Math.abs(tuner.get().freq - to) <= 0.2, `stuck at ${tuner.get().freq}`);
  }
});

test('slow arrow presses are not pulled back in static either', () => {
  const { env, run } = clock();
  const tuner = createTuner(env);
  let last = 88;
  for (let i = 0; i < 60 && tuner.get().freq < 92.5; i++) {
    tuner.set(tuner.get().freq + 0.1, 'key');
    run(3000);
    assert.ok(tuner.get().freq > last);
    last = tuner.get().freq;
  }
  assert.ok(tuner.get().freq >= 92.5);
});

test('arriving on the radio settles out of static, but lets a glide finish', () => {
  const { env, run } = clock();
  const tuner = createTuner(env, 103.5);
  tuner.land();
  run(3000);
  assert.equal(tuner.get().freq, 101.1);
  tuner.glideTo(88, 'route');
  run(300);
  tuner.land();
  run(3000);
  assert.equal(tuner.get().freq, 88);
});
