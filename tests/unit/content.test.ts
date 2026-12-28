import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { profile } from '../../src/content/profile.ts';
import { stationCopy, notFound } from '../../src/content/stations.ts';
import { projects } from '../../src/content/projects.ts';
import { studies } from '../../src/content/research.ts';
import { resume } from '../../src/content/resume.ts';

const everything = JSON.stringify({ profile, stationCopy, notFound, projects, studies, resume });

/** Walks any value and returns every object that has a `source` field. */
function facts(v: unknown): { text: string; source: string }[] {
  if (!v || typeof v !== 'object') return [];
  const own = 'source' in v ? [v as { text: string; source: string }] : [];
  return [...own, ...Object.values(v).flatMap(facts)];
}

test('content holds no phone number', () => {
  assert.doesNotMatch(everything, /\+91/);
  assert.doesNotMatch(everything.replace(/(?<=\d)[\s-]+(?=\d)/g, ''), /\d{10}/);
});

test('no link points at the private studies', () => {
  const urls = everything.match(/https?:\/\/[^"\s]+/g) ?? [];
  assert.ok(urls.length >= 3);
  for (const u of urls) assert.doesNotMatch(u, /naalu|trustml|belebele/i);
});

test('no placeholder text', () => {
  assert.doesNotMatch(everything, /lorem|\btodo\b|\btbd\b|coming soon|placeholder/i);
});

test('every fact names its source', () => {
  const all = facts({ profile, projects, studies });
  assert.ok(all.length >= 15);
  for (const f of all) assert.ok(['resume', 'brief', 'writeup'].includes(f.source), f.text);
});

test('baseline scores are labelled and results are marked pending', () => {
  const naalu = studies.find((s) => s.slug === 'naalu-belebele')!;
  assert.deepEqual(naalu.baseline!.scores.map((s) => s.value), ['82.7%', '41.1%']);
  assert.equal(naalu.baseline!.label, 'Qwen2.5-3B, full precision, before compression');
  assert.match(naalu.baseline!.note, /compression results are pending/i);
  const elsewhere = JSON.stringify({ profile, stationCopy, projects, facts: studies.map((s) => s.facts) });
  assert.doesNotMatch(elsewhere, /82\.7|41\.1/);
});

test('project copy makes no unsupported claims', () => {
  assert.doesNotMatch(JSON.stringify(projects), /machine learning|accura|clinical|diagnos/i);
  assert.doesNotMatch(everything, /retail intelligence|face recognition/i);
});

test('five stations in order with the approved titles', () => {
  assert.deepEqual(stationCopy.map((s) => [s.id, s.title]), [
    ['about', 'Good evening.'],
    ['projects', 'Things I’ve built'],
    ['research', 'Still awake, still asking'],
    ['resume', 'The short version'],
    ['contact', 'You made it to morning'],
  ]);
});

test('the public PDF is the copy that was checked for a phone number', () => {
  const file = readFileSync('public/MK_Vignesh_Resume.pdf');
  const recorded = readFileSync('scripts/public-pdf.sha256', 'utf8').trim();
  assert.equal(createHash('sha256').update(file).digest('hex'), recorded);
});

test('no text assumes a pronoun for Vignesh', () => {
  assert.doesNotMatch(everything, /\b(he|him|his|she|her|hers)\b/i);
});
