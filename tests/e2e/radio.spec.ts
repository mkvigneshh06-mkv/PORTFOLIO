import { test, expect } from '@playwright/test';
import { expectTuned, ready } from './helpers.ts';

const sizes = [[360, 640], [360, 740], [740, 360], [768, 1024], [1280, 720], [1920, 1080]] as const;

for (const [width, height] of sizes) {
  test(`home fits at ${width}x${height}`, async ({ page }, info) => {
    test.skip(info.project.name === 'phone', 'sizes are set here');
    await page.setViewportSize({ width, height });
    await ready(page);
    for (const [id, f] of [['about', 88], ['research', 97.3]] as const) {
      await page.locator(`#presets [data-preset=${id}]`).click();
      await expectTuned(page, id, f);
      const m = await page.evaluate(() => {
        const box = (q: string) => document.querySelector(q)!.getBoundingClientRect().toJSON() as DOMRect;
        const small = [...document.querySelectorAll<HTMLElement>('a, button, #tune')]
          .filter((e) => e.checkVisibility({ visibilityProperty: true }) && !e.matches('.skip'))
          .map((e) => ({ what: e.textContent!.trim() || e.id, r: e.getBoundingClientRect() }))
          .filter(({ r }) => r.width < 44 || r.height < 44)
          .map((e) => e.what);
        return {
          sideways: document.documentElement.scrollWidth - document.documentElement.clientWidth,
          top: box('.top'), card: box('[data-card]:not([hidden])'), radio: box('#radio'), small,
        };
      });
      expect(m.sideways).toBe(0);
      expect(m.small).toEqual([]);
      expect(m.top.top, 'the header stays in view').toBeGreaterThanOrEqual(0);
      expect(m.card.top, 'card clears the header').toBeGreaterThanOrEqual(m.top.bottom - 1);
      expect(m.radio.bottom, 'the radio is on screen').toBeLessThanOrEqual(height + 1);
      const apart = m.card.bottom <= m.radio.top + 1 || m.card.right <= m.radio.left + 1;
      expect(apart, `card ${JSON.stringify(m.card)} clears radio ${JSON.stringify(m.radio)}`).toBe(true);
    }
  });
}

test('preset labels are never cut off on the narrowest phone', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 });
  await ready(page);
  const cut = await page.locator('#presets a').evaluateAll((all) => all.filter((a) => a.scrollWidth > a.clientWidth).length);
  expect(cut).toBe(0);
});
