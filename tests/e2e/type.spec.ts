import { test, expect } from '@playwright/test';
import { MAIN, ready } from './helpers.ts';

test('lines of text stay a comfortable length, and names like Qwen2.5-3B never split', async ({ page }) => {
  for (const [id] of MAIN) {
    await ready(page, `/${id}`);
    await page.evaluate(() => document.fonts.ready);
    const found = await page.evaluate(() => {
      const long: string[] = [];
      const split: string[] = [];
      for (const e of document.querySelectorAll<HTMLElement>('main p, main li, main dd, main figcaption')) {
        if (!e.checkVisibility()) continue;
        const range = document.createRange();
        const walk = document.createTreeWalker(e, NodeFilter.SHOW_TEXT);
        const lines = new Map<number, number>();
        for (let n = walk.nextNode() as Text | null; n; n = walk.nextNode() as Text | null) {
          for (let i = 0; i < n.length; i++) {
            range.setStart(n, i);
            range.setEnd(n, i + 1);
            const y = Math.round(range.getBoundingClientRect().bottom);
            lines.set(y, (lines.get(y) ?? 0) + 1);
          }
          for (const m of n.data.matchAll(/\S*\d\S*-\S+|\S+-\S*\d\S*/g)) {
            range.setStart(n, m.index);
            range.setEnd(n, m.index + m[0].length);
            if (new Set([...range.getClientRects()].map((r) => Math.round(r.top))).size > 1) split.push(m[0]);
          }
        }
        const most = Math.max(0, ...lines.values());
        if (most > 78) long.push(`${most}: ${e.innerText.slice(0, 30)}`);
      }
      return { long, split };
    });
    expect(found, id).toEqual({ long: [], split: [] });
  }
});

test('resume dates share a line with their titles when they sit beside them', async ({ page }, info) => {
  test.skip(info.project.name === 'phone', 'dates sit under the title on phones');
  await ready(page, '/resume');
  await page.evaluate(() => document.fonts.ready);
  const gaps = await page.locator('.cv-entry:has(.when)').evaluateAll((all) =>
    all.map((e) => {
      const baseline = (q: string) => {
        const mark = document.createElement('span');
        mark.style.cssText = 'display:inline-block;width:0;height:0';
        e.querySelector(q)!.append(mark);
        const y = mark.getBoundingClientRect().bottom;
        mark.remove();
        return y;
      };
      return Math.abs(baseline('h3') - baseline('.when'));
    }));
  expect(gaps.length).toBeGreaterThan(3);
  for (const g of gaps) expect(g).toBeLessThan(1);
});

test('the three jars keep their names in line', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await ready(page, '/projects');
  // One label wraps to two lines at this width; it must not push its neighbours around.
  await page.locator('.jar').nth(1).locator('span').evaluate((e) => (e.textContent = 'Within range'));
  const tops = await page.locator('.jar strong').evaluateAll((all) => all.map((e) => Math.round(e.getBoundingClientRect().top)));
  expect(tops).toHaveLength(3);
  expect(new Set(tops).size).toBe(1);
});
