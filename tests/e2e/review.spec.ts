/** Faults found by the final review. Each of these failed before it was fixed. */
import { test, expect, type Page } from '@playwright/test';
import { expectTuned, reading, ready } from './helpers.ts';

const sound = (page: Page) => page.getByRole('switch', { name: 'Sound' });
const wheelNotch = (page: Page) => page.evaluate(() => scrollBy(0, 100));

test('gentle scrolling with pauses moves on and never jumps back', async ({ page }) => {
  await ready(page);
  let last = 0;
  for (let i = 0; i < 9; i++) {
    await wheelNotch(page);
    await page.waitForTimeout(1100);
    const { scroll } = await reading(page);
    expect(scroll).toBeGreaterThan(last);
    last = scroll;
  }
  expect((await reading(page)).dial).toBeGreaterThan(90);
});

test('coming back from dead air lands on a station, with focus on its button', async ({ page }) => {
  await ready(page, '/nowhere');
  await page.getByRole('link', { name: 'Back to the radio', exact: true }).click();
  // 103.5 is exactly between Resume and Contact.
  await expectTuned(page, 'resume', 101.1);
  await expect(page.locator('[data-card=resume] .key')).toBeFocused();
});

test('going home before the first page has finished loading binds the radio once', async ({ page }) => {
  let finish = () => {};
  const held = new Promise<void>((go) => (finish = go));
  await page.route('**/*.woff2', async (r) => {
    await held;
    await r.continue();
  });
  await page.goto('/about', { waitUntil: 'commit' });
  await expect(page.locator('#scene[data-drawn]')).toHaveCount(1);
  expect(await page.evaluate(() => document.readyState)).not.toBe('complete');
  await page.locator('.top .name a').click();
  await expect(page.locator('html[data-view=home][data-ready]')).toHaveCount(1);
  finish();
  await page.waitForLoadState('load');
  await expect(page.locator('html[data-view=home][data-ready]')).toHaveCount(1);
  await page.waitForTimeout(300);
  await page.locator('[data-card=about] .key').click();
  await expect(page.locator('html[data-view=page][data-ready]')).toHaveCount(1);
  await page.waitForTimeout(700);
  await page.mouse.move(300, 300);
  await page.evaluate(() => scrollTo(0, 600));
  await page.waitForTimeout(300);
  const { dial, scroll } = await reading(page);
  await page.waitForTimeout(1200);
  expect(dial).toBe(88);
  expect(await reading(page)).toMatchObject({ dial: 88, scroll });
});

test('home shows one card, not a pile, before its script runs', async ({ page }) => {
  await page.route('**/_astro/*.js', (r) => r.abort());
  await page.goto('/');
  await expect(page.locator('html.js')).toHaveCount(1);
  expect((await reading(page)).cards).toEqual(['about']);
});

test('the skip link on the radio keeps the station', async ({ page, browserName }) => {
  await ready(page);
  await page.locator('#presets [data-preset=research]').click();
  await expectTuned(page, 'research', 97.3);
  await page.locator('.skip').focus();
  await page.keyboard.press('Enter');
  await page.waitForTimeout(1200);
  await expectTuned(page, 'research', 97.3);
  await expect(page.locator('#stage')).toBeFocused();
  // Safari passes over links when tabbing, unless the visitor has asked for them.
  if (browserName === 'webkit') return;
  await page.keyboard.press('Tab');
  await expect(page.locator('[data-card=research] .key')).toBeFocused();
});

test('browser shortcuts still work with the dial or the beat grid focused', async ({ page }) => {
  await ready(page);
  await expect(page.locator('#scene[data-drawn]')).toHaveCount(1);
  for (const q of ['#tune', '[data-pad]']) {
    const swallowed = await page.locator(q).first().evaluate((e) =>
      !e.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', altKey: true, bubbles: true, cancelable: true })));
    expect(swallowed, q).toBe(false);
  }
  expect((await reading(page)).dial).toBe(88);
});

test.describe('when sound goes wrong', () => {
  const problems: string[] = [];
  test.beforeEach(async ({ page }) => {
    problems.length = 0;
    page.on('pageerror', (e) => problems.push(e.message));
  });

  test('a blocked browser is explained where everyone can see it', async ({ page, browserName }) => {
    test.skip(browserName === 'webkit', 'this WebKit has no Web Audio');
    await page.addInitScript(() => {
      localStorage.setItem('night-radio-sound', 'on');
      window.AudioContext = class extends AudioContext {
        resume = () => new Promise<void>(() => {});
        get state() {
          return 'suspended' as const;
        }
      };
    });
    await ready(page);
    // Left on last time: the first click tries, fails quietly, and the switch stays honest.
    await page.locator('#presets [data-preset=resume]').click();
    await page.waitForTimeout(1300);
    await expect(sound(page)).not.toBeChecked();
    await sound(page).click();
    const note = page.getByText('Your browser blocked the sound. Try the switch again.');
    await expect(note).toBeInViewport({ ratio: 1 });
    expect((await note.boundingBox())!.height).toBeGreaterThan(18);
    await expect(sound(page)).not.toBeChecked();
    expect(problems).toEqual([]);
  });

  for (const [wait, name] of [[1600, 'without a false warning'], [4000, 'even after it was given up on']] as const)
    test(`sound that is slow to start still starts, ${name}`, async ({ page, browserName }) => {
      test.skip(browserName === 'webkit', 'this WebKit has no Web Audio');
      await page.addInitScript((wait) => {
        const Real = window.AudioContext;
        window.AudioContext = class extends Real {
          up = false;
          get state() {
            return this.up ? super.state : ('suspended' as const);
          }
          async resume() {
            await new Promise((go) => setTimeout(go, wait));
            await super.resume();
            this.up = true;
            this.dispatchEvent(new Event('statechange'));
          }
        };
      }, wait);
      await ready(page);
      await sound(page).click();
      await expect(sound(page)).toBeChecked({ timeout: wait + 3000 });
      if (wait < 2000) await expect(page.locator('#notice')).toBeEmpty();
      expect(problems).toEqual([]);
    });

  test('a failed download is explained and can be tried again', async ({ page }) => {
    await page.route('**/engine*.js', (r) => r.abort());
    await ready(page);
    await expect(page.locator('#scene[data-drawn]')).toHaveCount(1);
    await sound(page).click();
    await expect(page.getByText('The sound didn’t load. Reload the page to try again.')).toBeInViewport();
    await expect(sound(page)).not.toBeChecked();
    expect(problems).toEqual([]);
  });

  test('if the device stops the sound, the switch says off and turns it on again', async ({ page, browserName }) => {
    test.skip(browserName === 'webkit', 'this WebKit has no Web Audio');
    await page.addInitScript(() => {
      const Real = window.AudioContext;
      window.AudioContext = class extends Real {
        constructor(o?: AudioContextOptions) {
          super(o);
          Object.assign(window, { ctx: this });
        }
      };
    });
    await ready(page);
    await sound(page).click();
    await expect(sound(page)).toBeChecked();
    await page.evaluate(() => (window as unknown as { ctx: AudioContext }).ctx.suspend());
    await expect(sound(page)).not.toBeChecked();
    await sound(page).click();
    await expect(sound(page)).toBeChecked();
  });
});

test('nothing ticks on the radio unless the Night Shift is showing in a visible tab', async ({ page }) => {
  await page.addInitScript(() => {
    let running = 0;
    const [start, end] = [window.setInterval, window.clearInterval];
    const mine = new Set<number>();
    window.setInterval = ((...a: Parameters<typeof start>) => {
      const id = start(...a) as unknown as number;
      if (a[1] === 40) mine.add(id), running++;
      return id;
    }) as typeof start;
    window.clearInterval = ((id: number) => {
      if (mine.delete(id)) running--;
      end(id);
    }) as typeof end;
    Object.defineProperty(window, 'ticking', { get: () => running });
  });
  const ticking = () => page.evaluate(() => (window as unknown as { ticking: number }).ticking);
  const turn = (f: number) => page.locator('#tune').evaluate((e, f) => {
    (e as HTMLInputElement).value = String(f);
    e.dispatchEvent(new Event('input', { bubbles: true }));
  }, f);
  const see = (hidden: boolean) => page.evaluate((h) => {
    Object.defineProperty(document, 'hidden', { value: h, configurable: true });
    document.dispatchEvent(new Event('visibilitychange'));
  }, hidden);
  await ready(page);
  await expect(page.locator('#scene[data-drawn]')).toHaveCount(1);
  expect(await ticking()).toBe(0);
  await turn(94.9);
  expect(await ticking()).toBe(1);
  await see(true);
  expect(await ticking()).toBe(0);
  await see(false);
  expect(await ticking()).toBe(1);
  await turn(92.5);
  expect(await ticking()).toBe(0);
});

test('a change in window height between stations keeps the frequency too', async ({ page }) => {
  await ready(page);
  await page.locator('#tune').dispatchEvent('pointerdown'); // held, so it doesn't settle
  await page.evaluate(() => scrollTo(0, Math.round((document.documentElement.scrollHeight - innerHeight) * 0.17)));
  await page.waitForTimeout(150);
  const { dial } = await reading(page);
  const size = page.viewportSize()!;
  await page.setViewportSize({ width: size.width, height: size.height - 56 });
  await page.waitForTimeout(400);
  expect(Math.abs((await reading(page)).dial - dial)).toBeLessThanOrEqual(0.1);
});

test('the address each page claims is the one in the sitemap', async ({ page, request }) => {
  const map = await (await request.get('/sitemap-0.xml')).text();
  for (const path of ['/', '/about', '/research']) {
    await page.goto(path);
    expect(map).toContain(`<loc>${await page.locator('link[rel=canonical]').getAttribute('href')}</loc>`);
  }
});
