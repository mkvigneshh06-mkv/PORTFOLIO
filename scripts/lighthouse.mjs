// Lighthouse, phone settings (slow 4G, 4x slower CPU). node scripts/lighthouse.mjs [runs] [page ...]
// Runs one page at a time, because pages measured side by side slow each other down.
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const runs = +(process.argv[2] ?? 1);
const pages = process.argv.length > 3 ? process.argv.slice(3) : ['home', 'about', 'projects', 'research', 'resume', 'contact'];
const dir = mkdtempSync(join(tmpdir(), 'lh-'));
const median = (a) => a.sort((x, y) => x - y)[a.length >> 1];
for (const page of pages) {
  const got = [];
  for (let i = 0; i < runs; i++) {
    const file = join(dir, `${page}-${i}.json`);
    spawnSync(process.execPath, ['node_modules/lighthouse/cli/index.js', `${process.env.BASE ?? 'http://localhost:4329'}/${page === 'home' ? '' : page}`,
      '--output=json', `--output-path=${file}`, '--quiet', '--chrome-flags=--headless=new'], { stdio: 'ignore' });
    got.push(JSON.parse(readFileSync(file, 'utf8')));
  }
  const cat = (k) => Math.round(median(got.map((g) => g.categories[k].score * 100)));
  const num = (k) => median(got.map((g) => g.audits[k].numericValue));
  console.log(`${page.padEnd(9)} perf ${cat('performance')}  a11y ${cat('accessibility')}  practice ${cat('best-practices')}  seo ${cat('seo')}  LCP ${(num('largest-contentful-paint') / 1000).toFixed(2)}s  FCP ${(num('first-contentful-paint') / 1000).toFixed(2)}s  TBT ${Math.round(num('total-blocking-time'))}ms  CLS ${num('cumulative-layout-shift').toFixed(3)}  ${Math.round(num('total-byte-weight') / 1024)} KB`);
  const bad = Object.values(got[0].audits).filter((a) => a.score !== null && a.score < 0.9 && a.scoreDisplayMode !== 'informative').map((a) => a.id);
  if (bad.length) console.log('          below 90:', bad.join(', '));
}
