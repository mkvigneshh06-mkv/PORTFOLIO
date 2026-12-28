import { test } from 'node:test';
import assert from 'node:assert/strict';
import { nextTier } from '../../src/lib/scene/quality.ts';

const frames = (slow: number) => Array.from({ length: 90 }, (_, i) => (i < slow ? 40 : 16));

test('half the frames running slow drops one level', () => {
  assert.equal(nextTier('high', frames(45)), 'medium');
  assert.equal(nextTier('medium', frames(45)), 'low');
});
test('a few slow frames change nothing', () => assert.equal(nextTier('high', frames(44)), 'high'));
test('low is the floor', () => assert.equal(nextTier('low', frames(90)), 'low'));
test('it waits for a full sample', () => assert.equal(nextTier('high', frames(90).slice(0, 60)), 'high'));
