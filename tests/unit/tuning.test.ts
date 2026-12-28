import { test } from 'node:test';
import assert from 'node:assert/strict';
import { stations } from '../../src/lib/tuning/stations.ts';
import {
  HOLD, clampFreq, detent, driftTarget, freqToProgress, progressToFreq, signalOf, stepStation, strongest,
} from '../../src/lib/tuning/tuning.ts';

const close = (a: number, b: number, tol = 0.01) => assert.ok(Math.abs(a - b) <= tol, `${a} is not within ${tol} of ${b}`);
const by = (id: string) => stations.find((s) => s.id === id)!;

test('signal is full on a station and gone at its edge', () => {
  for (const s of stations) {
    assert.equal(signalOf(s, s.f), 1);
    close(signalOf(s, s.f + s.width), 0, 1e-9);
    close(signalOf(s, s.f - s.width), 0, 1e-9);
  }
});

test('a hidden station cannot steal a main station that is still audible', () => {
  assert.equal(strongest(98.3).station, by('research'));
  assert.ok(strongest(98.3).signal > 0.3);
});

test('between stations there is only static', () => {
  for (const f of [89.6, 95.8, 103.5]) assert.deepEqual(strongest(f), { station: null, signal: 0 });
});

test('no two stations can be heard at once', () => {
  for (let i = 0; i <= 440; i++) {
    const f = 86 + i * 0.05;
    assert.ok(stations.filter((s) => signalOf(s, f) > 0).length <= 1, `two stations at ${f}`);
  }
});

test('scroll position and frequency convert both ways', () => {
  for (let i = 0; i <= 179; i++) {
    const f = 88 + i * 0.1;
    close(progressToFreq(freqToProgress(f)), f);
  }
});

test('scrolling never tunes backwards, and rests on each station', () => {
  let last = -Infinity;
  for (let i = 0; i <= 2000; i++) {
    const f = progressToFreq(i / 2000);
    assert.ok(f >= last - 1e-9);
    last = f;
  }
  const main = stations.filter((s) => !s.hidden);
  const seg = 1 / (main.length - 1);
  main.forEach((s, i) => {
    if (i > 0) close(progressToFreq((i - HOLD * 0.95) * seg), s.f, 1e-6);
    if (i < main.length - 1) close(progressToFreq((i + HOLD * 0.95) * seg), s.f, 1e-6);
  });
});

test('frequencies past the first and last station sit at the ends of the scroll', () => {
  assert.equal(freqToProgress(86), 0);
  assert.equal(freqToProgress(108), 1);
  assert.equal(clampFreq(50), 86);
  assert.equal(clampFreq(200), 108);
});

test('static drifts to the nearest main station, and a found station holds', () => {
  assert.equal(driftTarget(94.8), 94.9);
  assert.equal(driftTarget(94.2), 92.5);
  assert.equal(driftTarget(103.6), 105.9);
  assert.equal(driftTarget(89.6), 88);
});

test('stepping moves between main stations and stops at the ends', () => {
  assert.equal(stepStation(97.3, 1), 101.1);
  assert.equal(stepStation(105.9, 1), 105.9);
  assert.equal(stepStation(95, -1), 92.5);
  assert.equal(stepStation(88, -1), 88);
});

test('the dial resists near a station but never jumps or reverses', () => {
  assert.equal(detent(97.3), 97.3);
  assert.ok(Math.abs(detent(97.45) - 97.3) < 0.1);
  close(detent(95.8), 95.8, 1e-9);
  let last = -Infinity;
  for (let i = 0; i <= 2200; i++) {
    const f = detent(86 + i * 0.01);
    assert.ok(f >= last - 1e-9 && (last === -Infinity || f - last < 0.03));
    last = f;
  }
});
