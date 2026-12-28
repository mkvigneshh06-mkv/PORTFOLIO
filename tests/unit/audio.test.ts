import { test } from 'node:test';
import assert from 'node:assert/strict';
import { stations } from '../../src/lib/tuning/stations.ts';
import { arrangement, isDrum, STEPS } from '../../src/lib/audio/theme.ts';

const all = stations.map((s) => ({ id: s.id, a: arrangement(s.id) }));
const D_MINOR = [2, 4, 5, 7, 9, 10, 0];

test('every station has music that fills exactly eight bars', () => {
  for (const { id, a } of all) {
    for (const pass of [0, 1])
      for (let bar = 0; bar < 8; bar++) {
        const sounding = a.events.some((e) => (e.pass ?? pass) === pass && e.bar * 16 + e.step < (bar + 1) * 16 && e.bar * 16 + e.step + e.len > bar * 16);
        assert.ok(sounding, `${id} is silent in bar ${bar + 1}`);
      }
    for (const e of a.events) assert.ok(e.step >= 0 && e.bar * 16 + e.step + e.len <= STEPS, `${id} runs past the end`);
  }
});

test('every pitched note is in D natural minor', () => {
  for (const { id, a } of all)
    for (const e of a.events) if (!isDrum(e.voice)) assert.ok(D_MINOR.includes(e.midi % 12), `${id}: ${e.voice} ${e.midi}`);
});

test('tempo stays between 84 and 104', () => {
  for (const { id, a } of all) assert.ok(a.bpm >= 84 && a.bpm <= 104, id);
});

test('research and resume have no drums, and projects has the most', () => {
  const drums = (id: string) => arrangement(id).events.filter((e) => isDrum(e.voice)).length;
  assert.equal(drums('research'), 0);
  assert.equal(drums('resume'), 0);
  for (const { id } of all) if (id !== 'projects') assert.ok(drums(id) < drums('projects'), id);
});

test('no two stations share an arrangement', () => {
  assert.equal(new Set(all.map(({ a }) => JSON.stringify(a.events))).size, stations.length);
});

test('contact plays the melody an octave above about', () => {
  const tune = (id: string) => arrangement(id).events.filter((e) => e.voice === 'lead' && e.pass !== 1).map((e) => e.midi);
  assert.deepEqual(tune('contact'), tune('about').map((n) => n + 12));
});

test('the second time round is different, so eight bars never simply repeat', () => {
  for (const { id, a } of all) assert.ok(a.events.some((e) => e.pass === 0) && a.events.some((e) => e.pass === 1), id);
});
