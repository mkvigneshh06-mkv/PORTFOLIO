import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { siteAddress } from '../../scripts/address.mjs';

test('the site knows its own address wherever it is built', () => {
  assert.equal(siteAddress({}), 'http://localhost:4321');
  assert.equal(siteAddress({ VERCEL_PROJECT_PRODUCTION_URL: 'example.vercel.app' }), 'https://example.vercel.app');
  assert.equal(siteAddress({ SITE_URL: 'https://example.com', VERCEL_PROJECT_PRODUCTION_URL: 'example.vercel.app' }), 'https://example.com');
});

test('a Vercel build without an address stops instead of publishing localhost links', () => {
  assert.throws(() => siteAddress({ VERCEL: '1' }), /SITE_URL/);
});

test('Vercel builds with the size check and serves dist', () => {
  const v = JSON.parse(readFileSync('vercel.json', 'utf8'));
  assert.deepEqual([v.framework, v.buildCommand, v.outputDirectory], ['astro', 'npm run build', 'dist']);
});
