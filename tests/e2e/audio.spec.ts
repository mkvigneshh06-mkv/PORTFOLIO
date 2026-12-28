import { test, expect, type Page } from '@playwright/test';
import { expectTuned, ready } from './helpers.ts';

type Spy = Window & { made: AudioContext[] };

/** Keeps a list of every audio engine the page creates. */
const spy = (page: Page) =>
  page.addInitScript(() => {
    const w = window as unknown as Spy;
    w.made = [];
    const Real = window.AudioContext;
    window.AudioContext = class extends Real {
      constructor(o?: AudioContextOptions) {
        super(o);
        w.made.push(this);
      }
    };
  });
const made = (page: Page) => page.evaluate(() => (window as unknown as Spy).made.map((c) => ({ state: c.state, time: c.currentTime })));
const sound = (page: Page) => page.getByRole('switch', { name: 'Sound' });

// Playwright's WebKit for Windows is built without Web Audio, so sound can't be tested there. Safari has it.
test.beforeEach(async ({ page, browserName }, info) => {
  if (browserName !== 'webkit' || info.title.includes('no audio')) return;
  await page.goto('/404');
  test.skip(!(await page.evaluate(() => 'AudioContext' in window)), 'this WebKit has no Web Audio');
});

test('nothing audio exists until the switch is used', async ({ page }) => {
  await spy(page);
  await ready(page);
  await page.locator('#presets [data-preset=research]').click();
  await expectTuned(page, 'research', 97.3);
  expect(await made(page)).toEqual([]);
  await expect(sound(page)).not.toBeChecked();
});

test('one engine plays on across pages and never restarts', async ({ page }) => {
  await spy(page);
  await ready(page);
  await sound(page).click();
  await expect(sound(page)).toBeChecked();
  let last = 0;
  for (const id of ['about', 'projects', 'contact']) {
    await page.locator(id === 'about' ? '[data-card=about] .key' : `#presets [data-preset=${id}]`).click();
    await expect(page).toHaveURL(new RegExp(id));
    await expect(sound(page)).toBeChecked();
    await expect.poll(async () => (await made(page)).at(-1)!.time).toBeGreaterThan(last);
    const all = await made(page);
    expect(all).toHaveLength(1);
    expect(all[0].state).toBe('running');
    last = all[0].time;
  }
});

test('turning it off stops the engine, and the choice is remembered', async ({ page }) => {
  await spy(page);
  await ready(page);
  await sound(page).click();
  await expect(sound(page)).toBeChecked();
  await sound(page).click();
  await expect(sound(page)).not.toBeChecked();
  await expect.poll(async () => (await made(page))[0].state).toBe('suspended');
  expect(await page.context().cookies()).toEqual([]);
});

test('a hidden tab is silent, and comes back when shown', async ({ page }) => {
  await spy(page);
  await ready(page);
  await sound(page).click();
  await expect(sound(page)).toBeChecked();
  const show = (state: string) =>
    page.evaluate((v) => {
      Object.defineProperty(document, 'visibilityState', { value: v, configurable: true });
      Object.defineProperty(document, 'hidden', { value: v === 'hidden', configurable: true });
      document.dispatchEvent(new Event('visibilitychange'));
    }, state);
  await show('hidden');
  await expect.poll(async () => (await made(page))[0].state).toBe('suspended');
  await show('visible');
  await expect.poll(async () => (await made(page))[0].state).toBe('running');
});

test('a returning visitor who left sound on hears it after their first click, not before', async ({ page }) => {
  await spy(page);
  const problems: string[] = [];
  page.on('console', (m) => m.type() === 'error' && !/404/.test(m.text()) && problems.push(m.text()));
  page.on('pageerror', (e) => problems.push(e.message));
  await ready(page);
  await sound(page).click();
  await expect(sound(page)).toBeChecked();
  await page.reload();
  await expect(page.locator('html[data-ready]')).toHaveCount(1);
  expect(await made(page)).toEqual([]);
  await expect(sound(page)).not.toBeChecked();
  await page.locator('#presets [data-preset=resume]').click();
  await expect(sound(page)).toBeChecked();
  expect(problems).toEqual([]);
});

test('the switch still works when storage is blocked', async ({ page }) => {
  await page.addInitScript(() => {
    Storage.prototype.getItem = Storage.prototype.setItem = () => {
      throw new DOMException('blocked', 'SecurityError');
    };
  });
  await ready(page);
  await sound(page).click();
  await expect(sound(page)).toBeChecked();
});

test('if the browser has no audio, the switch says so and stays off', async ({ page }) => {
  await page.addInitScript(() => {
    // @ts-expect-error taking the feature away
    delete window.AudioContext;
  });
  await ready(page);
  await sound(page).click();
  await expect(sound(page)).not.toBeChecked();
  await expect(page.locator('#announce')).toContainText('Sound isn’t available in this browser.');
});
