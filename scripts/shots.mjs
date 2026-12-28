// Screenshots for review: node scripts/shots.mjs <out-dir> <spec...>
// A spec is path[@freq]:WxH, for example  /@97.3:1280x800  /projects:360x740  /projects+full:360x740
// Needs `astro preview` running on BASE (default http://localhost:4329).
import { chromium } from '@playwright/test';
import { mkdirSync } from 'node:fs';

const base = process.env.BASE ?? 'http://localhost:4329';
const [out, ...specs] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ channel: 'chrome' });

async function shoot(spec) {
  const [, path, full, freq, w, h] = spec.match(/^([^@+:]*)(\+full)?(?:@([\d.]+))?:(\d+)x(\d+)$/);
  const page = await browser.newPage({
    viewport: { width: +w, height: +h },
    deviceScaleFactor: +w < 760 ? 2 : 1,
    hasTouch: +w < 760,
  });
  const errors = [];
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto(base + path);
  await page.waitForSelector('html[data-ready]', { state: 'attached' });
  if (freq) {
    await page.evaluate((f) => {
      const t = document.querySelector('#tune');
      t.dispatchEvent(new PointerEvent('pointerdown'));
      t.value = f;
      t.dispatchEvent(new Event('input'));
    }, freq);
  }
  await page.waitForTimeout(+(process.env.WAIT ?? 1600));
  const name = `${(path.replace(/\W+/g, '-') || 'home').replace(/^-|-$/g, '') || 'home'}${freq ? `-${freq}` : ''}-${w}.png`;
  await page.screenshot({ path: `${out}/${name}`, fullPage: !!full });
  if (errors.length) console.log(name, 'ERRORS', errors);
  await page.close();
  return name;
}

const queue = [...specs];
await Promise.all(Array.from({ length: 4 }, async () => {
  while (queue.length) console.log(await shoot(queue.shift()));
}));
await browser.close();
