import { test } from 'node:test';
import assert from 'node:assert/strict';
import { keys, type SceneKey } from '../../src/lib/scene/keys.ts';
import { blendAt, contrast } from '../../src/lib/scene/blend.ts';
import { buildCity, buildingAt } from '../../src/lib/scene/city.ts';
import { mainStations } from '../../src/lib/tuning/stations.ts';

const size = { width: 1280, height: 560, seed: 11 };
const nums = (k: SceneKey) => Object.entries(k).filter((e): e is [string, number] => typeof e[1] === 'number' && e[0] !== 'f');

test('there is one scene per main station', () => {
  assert.deepEqual(keys.map((k) => k.f), mainStations.map((s) => s.f));
});

test('each station shows its own scene exactly', () => {
  keys.forEach((k) => {
    const { state } = blendAt(k.f);
    assert.deepEqual(Object.fromEntries(nums(state)), Object.fromEntries(nums(k)));
    assert.equal(state.panel, k.panel);
  });
});

test('the ends of the dial hold the first and last scene', () => {
  assert.equal(blendAt(86).state.panel, keys[0].panel);
  assert.equal(blendAt(108).state.panel, keys.at(-1)!.panel);
});

test('the night never cuts: every value moves in small steps', () => {
  const range = Object.fromEntries(nums(keys[0]).map(([n]) => {
    const all = keys.map((k) => k[n as 'sun']);
    return [n, Math.max(...all) - Math.min(...all) || 1];
  }));
  let last = blendAt(86).state;
  for (let i = 1; i <= 220; i++) {
    const now = blendAt(86 + i * 0.1).state;
    for (const [n, v] of nums(now)) {
      assert.ok(Math.abs(v - last[n as 'sun']) / range[n] <= 0.05, `${n} jumps near ${86 + i * 0.1}`);
    }
    last = now;
  }
});

test('text on the card is readable at every point in the night', () => {
  for (let i = 0; i <= 220; i++) {
    const f = 86 + i * 0.1;
    const { panel } = blendAt(f).state;
    assert.ok(contrast('#fff3ea', panel) >= 7, `ink at ${f}`);
    assert.ok(contrast('#ffe8c6', panel) >= 4.5, `cream at ${f}`);
  }
});

test('the same seed builds the same city', () => {
  assert.deepEqual(buildCity(size), buildCity(size));
  assert.notDeepEqual(buildCity(size), buildCity({ ...size, seed: 12 }));
});

test('the city covers the whole width at every depth, with varied roofs', () => {
  const city = buildCity(size);
  for (const depth of [0, 1] as const) {
    const row = city.filter((b) => b.depth === depth);
    assert.ok(row[0].x <= 0 && row.at(-1)!.x + row.at(-1)!.w >= size.width);
  }
  assert.ok(new Set(city.map((b) => b.roof)).size >= 7);
  assert.deepEqual(city.map((b) => b.sign).filter(Boolean).sort(), ['CAFE', 'HOTEL', 'OPEN']);
  assert.equal(new Set(city.map((b) => b.id)).size, city.length);
});

test('tapping picks the building in front', () => {
  const city = buildCity(size);
  const front = city.find((b) => b.depth === 2)!;
  const x = Math.max(1, front.x + front.w / 2);
  assert.equal(buildingAt(city, x, size.height - 5), front);
  assert.equal(buildingAt(city, 600, -50), null);
});
