import { test, expect } from '@playwright/test';
import { MAIN, ready } from './helpers.ts';

const PAGES = ['/', ...MAIN.map(([id]) => `/${id}`)];

test('no page contacts anyone else, sets a cookie or logs a problem', async ({ page, baseURL }) => {
  const outside: string[] = [];
  const problems: string[] = [];
  page.on('request', (r) => !r.url().startsWith(baseURL!) && !/^(data|blob):/.test(r.url()) && outside.push(r.url()));
  // Firefox remarks on one unused character in the Krona One file. The text we show is unaffected.
  const remark = /downloadable font: glyf: empty gid .*Krona One/;
  page.on('console', (m) => ['error', 'warning'].includes(m.type()) && !remark.test(m.text()) && problems.push(m.text()));
  page.on('pageerror', (e) => problems.push(e.message));
  for (const path of PAGES) {
    await ready(page, path);
    await expect(page.locator('#scene[data-drawn]')).toHaveCount(1);
    // Let downloads finish: Firefox reports one that is cut off by leaving.
    await page.waitForLoadState('networkidle');
  }
  expect(outside).toEqual([]);
  expect(problems).toEqual([]);
  expect(await page.context().cookies()).toEqual([]);
});

test('every file and page the site points to exists', async ({ page, request, baseURL }) => {
  const found = new Set<string>();
  for (const path of PAGES) {
    await page.goto(path);
    const refs = await page.evaluate(() =>
      [...document.querySelectorAll('[href], [src], meta[property="og:image"]')].map((e) => e.getAttribute('href') ?? e.getAttribute('src') ?? new URL(e.getAttribute('content')!).pathname));
    for (const r of refs) if (r.startsWith('/')) found.add(r.split('#')[0]);
    const hashes = refs.filter((r) => /^\/?[\w/]*#./.test(r));
    for (const h of hashes) {
      const [to, id] = h.split('#');
      const html = await (await request.get(new URL(to || path, baseURL).href)).text();
      expect(html, h).toContain(`id="${id}"`);
    }
  }
  expect(found.size).toBeGreaterThan(12);
  for (const path of found) expect((await request.get(path)).status(), path).toBe(200);
});

test('each page has its own title, description and share card', async ({ page }) => {
  const titles = new Set<string>();
  const descriptions = new Set<string>();
  for (const path of PAGES) {
    await page.goto(path);
    titles.add(await page.title());
    const d = (await page.locator('meta[name=description]').getAttribute('content'))!;
    descriptions.add(d);
    expect(d.length, path).toBeLessThanOrEqual(165);
    await expect(page.locator('h1')).toHaveCount(1);
  }
  expect(titles.size).toBe(PAGES.length);
  expect(descriptions.size).toBe(PAGES.length);
});

test('the sitemap lists the six pages and nothing else', async ({ request }) => {
  const index = await (await request.get('/sitemap-index.xml')).text();
  const map = new URL(index.match(/<loc>([^<]+)/)![1]).pathname;
  const paths = [...(await (await request.get(map)).text()).matchAll(/<loc>([^<]+)/g)].map((m) => new URL(m[1]).pathname.replace(/(.)\/$/, '$1'));
  expect(paths.sort()).toEqual([...PAGES].sort());
});
