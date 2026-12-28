import { test } from 'node:test';
import assert from 'node:assert/strict';
import { nutrientStatus, plateTotals, quantise, storedCurve, tiltPacket } from '../../src/lib/illustrations.ts';

test('a nutrient is below, within or above its range', () => {
  assert.equal(nutrientStatus(4.9, 5, 10), 'below');
  assert.equal(nutrientStatus(5, 5, 10), 'within');
  assert.equal(nutrientStatus(10, 5, 10), 'within');
  assert.equal(nutrientStatus(10.1, 5, 10), 'above');
});

test('the message carries the tilt and never a made-up health reading', () => {
  const p = tiltPacket(30);
  assert.equal(p.z_angle, 30);
  assert.equal(p.heart_rate, 'sample');
  assert.equal(p.spo2, 'sample');
});

test('fewer bits leave fewer possible values', () => {
  const distinct = (bits: number) => new Set(Array.from({ length: 5000 }, (_, i) => quantise(-1 + i / 2500, bits, -1, 1))).size;
  assert.equal(distinct(3), 8);
  assert.equal(distinct(4), 16);
  assert.equal(quantise(-1, 3, -1, 1), -1);
  assert.equal(quantise(1, 3, -1, 1), 1);
});

test('values outside the range are held at its ends', () => {
  assert.equal(quantise(4, 3, -1, 1), 1);
  assert.equal(quantise(-4, 3, -1, 1), -1);
});

test('the stored curve drifts further from the original as bits drop', () => {
  const error = (bits: number) => storedCurve(bits).reduce((n, p) => n + Math.abs(p.stored - p.value), 0);
  assert.ok(error(16) < 0.01);
  assert.ok(error(4) > error(16));
  assert.ok(error(3) > error(4));
});

test('the plate adds up every portion', () => {
  const none = plateTotals([]);
  assert.ok(Object.values(none).every((n) => n === 0));
  const one = plateTotals(['dal']);
  const two = plateTotals(['dal', 'dal']);
  for (const k of Object.keys(one) as (keyof typeof one)[]) assert.equal(two[k], one[k] * 2);
});
