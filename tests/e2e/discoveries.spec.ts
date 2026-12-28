import { test, expect, type Page } from '@playwright/test';
import { expectTuned, ready } from './helpers.ts';

const drawn = (page: Page) => expect(page.locator('#scene[data-drawn]')).toHaveCount(1);
const card = (page: Page, id: string) => page.locator(`[data-card=${id}]`);

/** Turn the dial straight to a frequency, the way a finger on it would. */
const turn = (page: Page, f: number) =>
  page.locator('#tune').evaluate((el, v) => {
    (el as HTMLInputElement).value = v;
    el.dispatchEvent(new Event('input', { bubbles: true }));
  }, f.toFixed(1));
async function dialTo(page: Page, f: number, id: string) {
  await drawn(page);
  await turn(page, f);
  await expectTuned(page, id, f);
}
/** Average colour of a square of the scene, in 0 to 255. */
const patch = (page: Page, x: number, y: number, size = 30) =>
  page.evaluate(([x, y, size]) => {
    const c = document.querySelector<HTMLCanvasElement>('#sky')!;
    const k = c.width / c.clientWidth;
    const d = c.getContext('2d')!.getImageData((x - size / 2) * k, (y - size / 2) * k, size * k, size * k).data;
    let sum = 0;
    for (let i = 0; i < d.length; i += 4) sum += d[i] + d[i + 1] + d[i + 2];
    return sum / (d.length / 4) / 3;
  }, [x, y, size]);

for (const [id, f] of [['blackout', 90.3], ['night-shift', 94.9], ['spot-the-leak', 99.2]] as const) {
  test(`${id} can be found by dial, keys and scroll`, async ({ page }) => {
    await ready(page);
    await dialTo(page, f, id);
    await expect(card(page, id).getByRole('heading')).toBeVisible();

    const scrolled = await page.evaluate(() => scrollY);

    await turn(page, f - 0.6);
    await page.locator('#tune').focus();
    for (let i = 0; i < 6; i++) await page.keyboard.press('ArrowRight');
    await expectTuned(page, id, f);

    await page.locator('#presets [data-preset=contact]').click();
    await expectTuned(page, 'contact', 105.9);
    await page.evaluate((y) => scrollTo(0, y), scrolled);
    await expect(card(page, id)).toBeVisible();
  });
}

test('lights out darkens the city and brings out the sky', async ({ page }, info) => {
  await ready(page);
  await drawn(page);
  await dialTo(page, 90.3, 'blackout');
  const status = card(page, 'blackout').getByRole('status');
  const wide = info.project.name !== 'phone';
  const sky = () => patch(page, 900, 120, 160);
  const before = wide ? await sky() : 0;
  await card(page, 'blackout').getByRole('button', { name: 'Lights out' }).click();
  await expect(status).toContainText('Every light is off');
  // On a phone, buildings and clouds fill most of the sky, so the brightness is only measured on a wide screen.
  if (wide) await expect.poll(sky).toBeGreaterThan(before + 1);
  await card(page, 'blackout').getByRole('button', { name: 'Lights on' }).click();
  await expect(card(page, 'blackout').getByRole('button', { name: 'Lights out' })).toBeVisible();
});

test('at Blackout, tapping a building always switches it off', async ({ page }, info) => {
  test.skip(info.project.name === 'phone', 'same code, different positions');
  await ready(page);
  await drawn(page);
  await dialTo(page, 90.3, 'blackout');
  const sill = (await page.locator('#sill').boundingBox())!.y;
  await page.mouse.click(1280 * 0.72, sill - 75);
  await expect(card(page, 'blackout').getByRole('status')).toContainText(/1 building is dark/);
});

test('a light switched off stays off on the next page', async ({ page }, info) => {
  test.skip(info.project.name === 'phone', 'same code, different positions');
  await ready(page);
  await drawn(page);
  await dialTo(page, 90.3, 'blackout');
  await card(page, 'blackout').getByRole('button', { name: 'Lights out' }).click();
  await page.locator('header a[href="/research"]').click();
  await expect(page).toHaveURL(/research/);
  await page.locator('header .name a').click();
  await dialTo(page, 90.3, 'blackout');
  await expect(card(page, 'blackout').getByRole('button', { name: 'Lights on' })).toBeVisible();
});

test('the beat grid is 64 labelled switches that work by keyboard', async ({ page }) => {
  await ready(page);
  await dialTo(page, 94.9, 'night-shift');
  const beat = card(page, 'night-shift');
  const pads = beat.locator('[data-pad]');
  await expect(pads).toHaveCount(64);
  const labels = await pads.evaluateAll((all) => all.map((b) => b.getAttribute('aria-label')));
  expect(new Set(labels).size).toBe(64);
  expect(labels[4]).toBe('Kick, step 5');
  await beat.getByRole('button', { name: 'Clear the beat' }).click();
  await expect(beat.locator('[data-pad][aria-pressed=true]')).toHaveCount(0);
  const first = beat.getByRole('button', { name: 'Kick, step 1', exact: true });
  await first.focus();
  await page.keyboard.press('Space');
  await expect(first).toHaveAttribute('aria-pressed', 'true');
  await page.keyboard.press('ArrowRight');
  await expect(beat.getByRole('button', { name: 'Kick, step 2', exact: true })).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await expect(first).not.toBeFocused();
});

test('every pad is big enough for a finger', async ({ page }) => {
  await ready(page);
  await dialTo(page, 94.9, 'night-shift');
  const small = await card(page, 'night-shift').locator('button, label').evaluateAll((all) =>
    all.filter((b) => b.checkVisibility()).map((b) => b.getBoundingClientRect()).filter((r) => r.width < 43.5 || r.height < 43.5).length);
  expect(small).toBe(0);
});

test('the beat keeps running with the sound off', async ({ page }) => {
  await ready(page);
  await dialTo(page, 94.9, 'night-shift');
  const now = () => card(page, 'night-shift').locator('[data-pad].now').first().getAttribute('aria-label');
  const a = await now();
  await expect.poll(now).not.toBe(a);
  await expect(card(page, 'night-shift')).toContainText('Turn on Sound to hear it.');
});

test('Spot the Leak explains a wrong line and fixes the right one', async ({ page }) => {
  await ready(page);
  await dialTo(page, 99.2, 'spot-the-leak');
  const game = card(page, 'spot-the-leak');
  const lines = game.locator('[data-line]');
  await expect(lines).toHaveCount(6);
  await expect(game).toContainText('The script is made up.');
  await game.getByRole('button', { name: 'data = load("houses.csv")' }).click();
  await expect(game.getByRole('status')).toContainText('Nothing has been split yet');
  await game.getByRole('button', { name: 'scaler = Scaler().fit(data)' }).click();
  await expect(game.getByRole('status')).toContainText('That’s the leak');
  await expect(lines.nth(1)).toContainText('train, test = split(data)');
  await expect(lines.nth(2)).toContainText('scaler = Scaler().fit(train)');
  await expect(game).toContainText('made-up');
  const words = (await game.innerText()).toLowerCase();
  expect(words).not.toContain('trustml');
  expect(words).not.toMatch(/\d+%|\b(240|160)\b/);
  await game.getByRole('button', { name: 'Start again' }).click();
  await expect(lines.nth(1)).toContainText('scaler = Scaler().fit(data)');
});

test('hidden stations fit on the screen', async ({ page }) => {
  await ready(page);
  for (const [id, f] of [['blackout', 90.3], ['night-shift', 94.9], ['spot-the-leak', 99.2]] as const) {
    await dialTo(page, f, id);
    const r = (await card(page, id).boundingBox())!;
    const top = (await page.locator('.top').boundingBox())!;
    const radio = (await page.locator('#radio').boundingBox())!;
    expect(r.y, id).toBeGreaterThanOrEqual(top.y + top.height - 1);
    expect(r.y + r.height, id).toBeLessThanOrEqual(radio.y + 1);
  }
  const game = card(page, 'spot-the-leak');
  await game.locator('[data-line]').nth(1).click();
  const solved = (await game.boundingBox())!;
  expect(solved.y + solved.height, 'solved').toBeLessThanOrEqual((await page.locator('#radio').boundingBox())!.y + 1);
});

test.describe('the fogged window', () => {
  test.use({ contextOptions: { reducedMotion: 'reduce' } });
  test('wiping clears the fog, and it comes back', async ({ page }, info) => {
    await page.clock.install();
    await ready(page);
    await drawn(page);
    await page.clock.runFor(500);
    await dialTo(page, 97.3, 'research');
    await page.clock.runFor(200);
    const [x, y] = info.project.name === 'phone' ? [180, 150] : [900, 150];
    const spot = () => patch(page, x, y);
    const fogged = await spot();
    await page.mouse.move(x - 60, y);
    await page.mouse.move(x + 60, y, { steps: 12 });
    await page.clock.runFor(100);
    const wiped = await spot();
    expect(Math.abs(fogged - wiped)).toBeGreaterThan(8);
    await page.clock.fastForward(23_000);
    await page.clock.runFor(100);
    expect(Math.abs((await spot()) - fogged)).toBeLessThan(4);
  });
});

test('nothing flashes more than three times a second', async ({ page }) => {
  await ready(page);
  await drawn(page);
  for (const [f, id] of [[92.5, 'projects'], [94.9, 'night-shift'], [97.3, 'research'], [95.8, null]] as const) {
    if (id) await dialTo(page, f, id);
    else
      await page.locator('#tune').evaluate((el) => {
        el.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
        (el as HTMLInputElement).value = '95.8';
        el.dispatchEvent(new Event('input', { bubbles: true }));
      });
    const worst = await page.evaluate(async () => {
      const [cols, rows] = [12, 8];
      const small = document.createElement('canvas');
      [small.width, small.height] = [cols, rows];
      const g = small.getContext('2d', { willReadFrequently: true })!;
      const seen: number[][] = [];
      const t0 = performance.now();
      await new Promise<void>((done) => {
        requestAnimationFrame(function look() {
          g.drawImage(document.querySelector<HTMLCanvasElement>('#sky')!, 0, 0, cols, rows);
          const d = g.getImageData(0, 0, cols, rows).data;
          const lin = (v: number) => (v / 255) ** 2.2;
          seen.push(Array.from({ length: cols * rows }, (_, i) => 0.2126 * lin(d[i * 4]) + 0.7152 * lin(d[i * 4 + 1]) + 0.0722 * lin(d[i * 4 + 2])));
          performance.now() - t0 < 2000 ? requestAnimationFrame(look) : done();
        });
      });
      // A flash is a rise and a fall of at least 10% of full brightness.
      let most = 0;
      for (let i = 0; i < cols * rows; i++) {
        let [ref, way, turns] = [seen[0][i], 0, 0];
        for (const s of seen) {
          const d = s[i] - ref;
          if (Math.abs(d) >= 0.1) {
            if (Math.sign(d) !== way) turns++;
            way = Math.sign(d);
            ref = s[i];
          } else if (Math.sign(d) === way) ref = s[i];
        }
        most = Math.max(most, turns / 2 / 2);
      }
      return most;
    });
    expect(worst, id ?? 'static').toBeLessThanOrEqual(3);
  }
});

test('the hidden stations are wired up once, even when the city loads before the rest of the page', async ({ page }) => {
  // A slow picture holds back the browser's load event, as a slow connection would.
  let finish = () => {};
  const held = new Promise<void>((go) => (finish = go));
  await page.route('**/slow.png', async (r) => {
    await held;
    await r.fulfill({ status: 204 });
  });
  await page.addInitScript(() =>
    addEventListener('DOMContentLoaded', () => {
      const slow = new Image();
      slow.src = '/slow.png';
      document.body.append(slow);
    }));
  await page.goto('/', { waitUntil: 'commit' });
  await drawn(page);
  await expect(page.locator('html[data-ready]')).toHaveCount(0);
  finish();
  await expect(page.locator('html[data-ready]')).toHaveCount(1);
  await dialTo(page, 90.3, 'blackout');
  await card(page, 'blackout').getByRole('button', { name: 'Lights out' }).click();
  await expect(card(page, 'blackout').getByRole('status')).toContainText('Every light is off');
});

test('the city stays dark when the screen turns', async ({ page }) => {
  /** Share of the lower city as bright as a lit window. Headlights count too, so it is never quite nothing. */
  const bright = async () => {
    await page.waitForTimeout(600);
    return page.evaluate(() => {
      const c = document.querySelector<HTMLCanvasElement>('#sky')!;
      const k = c.width / c.clientWidth;
      const d = c.getContext('2d')!.getImageData(0, 330 * k, c.width, 150 * k).data;
      let n = 0;
      for (let i = 0; i < d.length; i += 4) if (d[i] > 200 && d[i + 1] > 150) n++;
      return n / (d.length / 4);
    });
  };
  const start = page.viewportSize()!;
  const turned = { width: 740, height: 700 };
  await ready(page);
  await page.setViewportSize(turned);
  await dialTo(page, 90.3, 'blackout');
  const lit = await bright();
  await page.setViewportSize(start);
  await expectTuned(page, 'blackout', 90.3);
  await card(page, 'blackout').getByRole('button', { name: 'Lights out' }).click();
  await expect(card(page, 'blackout').getByRole('status')).toContainText('Every light is off');
  await page.setViewportSize(turned);
  expect(await bright()).toBeLessThan(lit * 0.35);
  await expect(card(page, 'blackout').getByRole('status')).toContainText('Every light is off');
});
