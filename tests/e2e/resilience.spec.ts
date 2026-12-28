import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { MAIN, expectTuned, ready } from './helpers.ts';

const turn = (page: Page, f: number) =>
  page.locator('#tune').evaluate((el, v) => {
    (el as HTMLInputElement).value = v;
    el.dispatchEvent(new Event('input', { bubbles: true }));
  }, f.toFixed(1));

/** 1280x800 zoomed to 200% and 400%, a tiny phone, and a phone on its side. */
for (const [w, h] of [[640, 400], [320, 256], [360, 560], [320, 568], [844, 390]]) {
  test(`every station can be opened at ${w}x${h}`, async ({ page }, info) => {
    test.skip(info.project.name === 'phone', 'sizes are set here');
    await page.setViewportSize({ width: w, height: h });
    await ready(page);
    for (const [id, f] of MAIN) {
      await turn(page, f);
      await expectTuned(page, id, f);
      const key = page.locator(`[data-card=${id}] .key`);
      await key.focus();
      const reachable = () => key.evaluate((e) => {
        const r = e.getBoundingClientRect();
        const seen = [[0.1, 0.1], [0.9, 0.1], [0.5, 0.5], [0.1, 0.9], [0.9, 0.9]].every(([x, y]) => {
          const at = document.elementFromPoint(r.x + r.width * x, r.y + r.height * y);
          return at === e || e.contains(at);
        });
        return seen && r.top >= 0 && r.bottom <= innerHeight;
      });
      await expect.poll(reachable, id).toBe(true);
    }
    const boxes = await page.locator('.top > *').evaluateAll((all) =>
      all.filter((e) => e.checkVisibility()).map((e) => [e.getBoundingClientRect().left, e.getBoundingClientRect().right, e.scrollWidth - e.clientWidth]));
    boxes.forEach(([left, , spill], i) => {
      if (i) expect(left).toBeGreaterThanOrEqual(boxes[i - 1][1]);
      expect(spill).toBeLessThanOrEqual(0);
    });
    expect(boxes.at(-1)![1]).toBeLessThanOrEqual(w);
  });
}

test('losing the pointer mid-drag lets go of the knob cleanly', async ({ page }, info) => {
  test.skip(info.project.name === 'phone', 'no knob on phones');
  await ready(page);
  const knob = page.locator('#knob');
  const b = (await knob.boundingBox())!;
  await page.mouse.move(b.x + b.width * 0.9, b.y + b.height * 0.5);
  await page.mouse.down();
  await page.mouse.move(b.x + b.width * 0.7, b.y + b.height * 0.9, { steps: 5 });
  await knob.evaluate((e) => {
    for (let id = 0; id < 9; id++) if (e.hasPointerCapture(id)) e.releasePointerCapture(id);
  });
  await page.mouse.move(b.x + b.width * 0.1, b.y + b.height * 0.2, { steps: 5 });
  await page.mouse.up();
  await expect(page.locator('#radio')).not.toHaveClass(/held/);
  await expect.poll(() => page.locator('[data-card]:visible').count()).toBe(1);
});

test('switching windows mid-drag lets go of the dial', async ({ page }) => {
  await ready(page);
  await page.locator('#tune').dispatchEvent('pointerdown');
  await turn(page, 91.6);
  await expect(page.locator('#radio')).toHaveClass(/held/);
  await page.evaluate(() => dispatchEvent(new Event('blur')));
  await expect(page.locator('#radio')).not.toHaveClass(/held/);
  await expect.poll(() => page.locator('[data-card]:visible').count()).toBe(1);
});

test('text still fits when a reader widens its spacing', async ({ page }) => {
  for (const path of ['/', ...MAIN.map(([id]) => `/${id}`)]) {
    await ready(page, path);
    await page.addStyleTag({ content: '*{line-height:1.5!important;letter-spacing:.12em!important;word-spacing:.16em!important}p{margin-bottom:2em!important}' });
    const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(over, path).toBeLessThanOrEqual(0);
  }
});

test.describe('in high contrast mode', () => {
  test.use({ contextOptions: { forcedColors: 'active' } });
  test('controls keep an edge, and what is chosen still shows', async ({ page, browserName }) => {
    test.skip(browserName !== 'chromium', 'only Chromium can imitate it');
    await ready(page);
    await expect(page.locator('#scene[data-drawn]')).toHaveCount(1);
    await turn(page, 94.9);
    const edge = (q: string) => page.locator(q).first().evaluate((e) => parseFloat(getComputedStyle(e).borderTopWidth));
    for (const q of ['.shell', '#presets a', '.dial', '[data-pad]', '[data-clear-beat]', '.top .link']) expect(await edge(q), q).toBeGreaterThan(0);
    const colour = (q: string) => page.locator(q).first().evaluate((e) => getComputedStyle(e).backgroundColor);
    expect(await colour('[data-pad][aria-pressed=true]')).not.toBe(await colour('[data-pad][aria-pressed=false]'));
    await turn(page, 88);
    expect(await colour('#presets [aria-current]')).not.toBe(await colour('#presets a:not([aria-current])'));
  });
});

test.describe('automated accessibility checks', () => {
  const check = async (page: Page, what: string) => {
    const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice']).analyze();
    expect(violations.map((v) => `${what}: ${v.id}: ${v.nodes.map((n) => n.target).join(' | ')}`)).toEqual([]);
  };
  test('station pages', async ({ page }) => {
    for (const path of [...MAIN.map(([id]) => `/${id}`), '/nowhere']) {
      await ready(page, path);
      await check(page, path);
    }
  });
  test('every station on the dial', async ({ page }) => {
    await ready(page);
    await expect(page.locator('#scene[data-drawn]')).toHaveCount(1);
    for (const f of [88, 90.3, 92.5, 94.9, 97.3, 99.2, 101.1, 105.9]) {
      await turn(page, f);
      await check(page, String(f));
    }
  });
});

test('nothing runs off the side on a small phone with text at twice the size', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  for (const path of ['/', ...MAIN.map(([id]) => `/${id}`), '/nowhere']) {
    await ready(page, path);
    await page.addStyleTag({ content: 'html{font-size:200%!important}' });
    const off = await page.evaluate(() =>
      [...document.querySelectorAll('main *, .top *, #presets a')]
        .filter((e) => e.checkVisibility({ visibilityProperty: true }) && !e.closest('svg, .word'))
        .filter((e) => {
          const range = document.createRange();
          range.selectNodeContents(e);
          // The sound switch keeps its words for screen readers only at this width.
          if (e.matches('.sound')) return e.getBoundingClientRect().right > innerWidth;
          return Math.max(e.getBoundingClientRect().right, range.getBoundingClientRect().right) > innerWidth + 1;
        })
        .map((e) => `${e.localName}.${e.className} ${e.textContent!.trim().slice(0, 24)}`));
    expect.soft(off, path).toEqual([]);
  }
});
