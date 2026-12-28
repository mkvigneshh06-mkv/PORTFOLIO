import { test, expect } from '@playwright/test';
import { MAIN, expectTuned, reading, ready } from './helpers.ts';

const angle = (f: number) => ((((f - 97) * 13 + 180) % 360) + 360) % 360 - 180;
const near = (a: number, b: number, tol: number) => Math.abs(a - b) <= tol;

test.beforeEach(async ({ page }) => ready(page));

test('presets move the dial, knob, scroll and card together', async ({ page }) => {
  const hasKnob = await page.locator('#knob').isVisible();
  const seen: number[] = [];
  for (const [id, f] of MAIN) {
    await page.locator(`#presets [data-preset=${id}]`).click();
    await expectTuned(page, id, f);
    if (hasKnob) await expect.poll(async () => near((await reading(page)).knob, angle(f), 1)).toBe(true);
    seen.push((await reading(page)).scroll);
  }
  expect(seen).toEqual([...seen].sort((a, b) => a - b));
  expect(new Set(seen).size).toBe(5);
});

test('scrolling moves everything else', async ({ page }) => {
  const room = await page.evaluate(() => document.documentElement.scrollHeight - innerHeight);
  for (const i of [1, 2, 3, 4]) {
    await page.evaluate((y) => scrollTo(0, y), (room * i) / 4);
    await expectTuned(page, MAIN[i][0], MAIN[i][1]);
  }
});

test('keys nudge, step between stations and reach the ends', async ({ page }) => {
  await page.locator('#tune').focus();
  await page.keyboard.press('ArrowRight');
  expect((await reading(page)).dial).toBe(88.1);
  await page.keyboard.press('PageUp');
  await expectTuned(page, 'projects', 92.5);
  await page.keyboard.press('PageDown');
  await expectTuned(page, 'about', 88);
  await page.keyboard.press('End');
  await expectTuned(page, 'contact', 105.9);
  await page.keyboard.press('Home');
  await expectTuned(page, 'about', 88);
});

test('dragging the dial tunes, and letting go settles on the station', async ({ page }) => {
  const box = (await page.locator('#tune').boundingBox())!;
  const x = (f: number) => box.x + ((f - 86) / 22) * box.width;
  await page.mouse.move(x(88), box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(x(93.4), box.y + box.height / 2, { steps: 12 });
  const held = await reading(page);
  expect(held.dial).toBeGreaterThan(92.6);
  expect(held.scroll).toBeGreaterThan(100);
  await page.mouse.up();
  await expectTuned(page, 'projects', 92.5);
});

test('the dial says the frequency and the station out loud', async ({ page }) => {
  const tune = page.locator('#tune');
  await expect(tune).toHaveAttribute('aria-valuetext', '88.0, About');
  await tune.focus();
  for (let i = 0; i < 16; i++) await page.keyboard.press('ArrowRight');
  await expect(tune).toHaveAttribute('aria-valuetext', '89.6, static');
});

test('a change in window height keeps the frequency', async ({ page }) => {
  await page.locator('#presets [data-preset=research]').click();
  await expectTuned(page, 'research', 97.3);
  const size = page.viewportSize()!;
  await page.setViewportSize({ width: size.width, height: size.height - 56 });
  await page.waitForTimeout(900);
  expect(near((await reading(page)).dial, 97.3, 0.05)).toBe(true);
});

test.describe('on a wide screen', () => {
  test.skip(({ viewport }) => viewport!.width < 760, 'phones have no knob');
  test('turning the knob tunes', async ({ page }) => {
    const box = (await page.locator('#knob').boundingBox())!;
    const [cx, cy, r] = [box.x + box.width / 2, box.y + box.height / 2, box.width * 0.35];
    await page.mouse.move(cx, cy - r);
    await page.mouse.down();
    for (let d = 5; d <= 60; d += 5) await page.mouse.move(cx + r * Math.sin((d * Math.PI) / 180), cy - r * Math.cos((d * Math.PI) / 180));
    expect((await reading(page)).dial).toBeGreaterThan(91.5);
    await page.mouse.up();
    await expectTuned(page, 'projects', 92.5);
  });
});

test.describe('with reduced motion', () => {
  test.use({ contextOptions: { reducedMotion: 'reduce' } });
  test('presets jump straight there', async ({ page }) => {
    const f = await page.evaluate(() => {
      document.querySelector<HTMLElement>('#presets [data-preset=contact]')!.click();
      return document.querySelector<HTMLInputElement>('#tune')!.value;
    });
    expect(f).toBe('105.9');
  });
});
