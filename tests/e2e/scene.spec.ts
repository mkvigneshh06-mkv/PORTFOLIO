import { test, expect, type Page } from '@playwright/test';
import { expectTuned, ready } from './helpers.ts';

const picture = (page: Page) => page.evaluate(() => document.querySelector<HTMLCanvasElement>('#sky')!.toDataURL('image/jpeg', 0.6));
const drawn = (page: Page) => expect(page.locator('#scene[data-drawn]')).toHaveCount(1, { timeout: 10_000 });

test('the city moves while the tab is visible and rests while it is hidden', async ({ page }) => {
  await ready(page);
  await drawn(page);
  const a = await picture(page);
  await page.waitForTimeout(400);
  expect(await picture(page)).not.toBe(a);
  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await page.waitForTimeout(150);
  const b = await picture(page);
  await page.waitForTimeout(500);
  expect(await picture(page)).toBe(b);
  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => false });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await expect.poll(async () => (await picture(page)) !== b).toBe(true);
});

test('the scene lights the radio and the card', async ({ page }) => {
  await ready(page);
  await drawn(page);
  const vars = () => page.evaluate(() => {
    const s = getComputedStyle(document.documentElement);
    return [s.getPropertyValue('--panel').trim(), s.getPropertyValue('--rim').trim()];
  });
  await page.locator('#presets [data-preset=contact]').click();
  await expectTuned(page, 'contact', 105.9);
  await expect.poll(vars).toEqual(['#47203b', '#ffdf9a']);
});

test('tapping a building switches its lights', async ({ page }) => {
  await ready(page);
  await drawn(page);
  const { width } = page.viewportSize()!;
  const sill = (await page.locator('#sill').boundingBox())!;
  const at = { x: width * 0.72, y: sill.y - 75 };
  const lights = () => page.evaluate(({ x, y }) => {
    const c = document.querySelector<HTMLCanvasElement>('#sky')!;
    const k = c.width / c.clientWidth;
    const d = c.getContext('2d')!.getImageData((x - 10) * k, (y - 40) * k, 80 * k, 90 * k).data;
    let sum = 0;
    for (let i = 0; i < d.length; i += 4) sum += d[i] + d[i + 1];
    return sum / d.length;
  }, at);
  test.skip(page.viewportSize()!.width < 760, 'the card covers this spot on phones');
  const before = await lights();
  await page.mouse.click(at.x, at.y);
  await expect.poll(async () => Math.abs((await lights()) - before)).toBeGreaterThan(3);
});

test.describe('with reduced motion', () => {
  test.use({ contextOptions: { reducedMotion: 'reduce' } });
  test('the picture is still, on a station and in static', async ({ page }) => {
    await ready(page);
    await drawn(page);
    for (const f of ['97.3', '95.8']) {
      await page.evaluate((v) => {
        const t = document.querySelector<HTMLInputElement>('#tune')!;
        t.dispatchEvent(new PointerEvent('pointerdown'));
        t.value = v;
        t.dispatchEvent(new Event('input'));
      }, f);
      await page.waitForTimeout(1500);
      const a = await picture(page);
      await page.waitForTimeout(800);
      expect(await picture(page)).toBe(a);
    }
  });
});
