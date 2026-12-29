/** Every section opens with the whole radio. Scrolling down folds it into a navigation bar. */
import { test, expect, type Page } from '@playwright/test';
import { MAIN, expectTuned, reading, ready } from './helpers.ts';

const folded = (page: Page) => page.locator('html[data-folded]');
const height = (page: Page) => page.locator('#radio').evaluate((e) => e.getBoundingClientRect().height);
const scrollTo = (page: Page, y: number) => page.evaluate((y) => window.scrollTo(0, y), y);
const isPage = async (page: Page, id: string, f: number) => {
  await expect(page).toHaveURL(new RegExp(`/${id}/?$`));
  await expect.poll(async () => (await reading(page)).dial).toBe(f);
};
const drag = async (page: Page, to: number, letGo = true) => {
  const box = (await page.locator('#tune').boundingBox())!;
  const x = (f: number) => box.x + ((f - 86) / 22) * box.width;
  await page.mouse.move(x((await reading(page)).dial), box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(x(to), box.y + box.height / 2, { steps: 10 });
  if (letGo) await page.mouse.up();
};

test('every section starts with the same radio as the home page', async ({ page }) => {
  await ready(page);
  const home = await height(page);
  for (const [id] of MAIN) {
    await ready(page, `/${id}`);
    await expect(folded(page)).toHaveCount(0);
    expect(Math.abs((await height(page)) - home), id).toBeLessThan(2);
    await expect(page.locator('#tune')).toBeVisible();
    // The heading can be read above it.
    const [title, radio] = [await page.locator('h1').boundingBox(), await page.locator('#radio').boundingBox()];
    expect(title!.y + title!.height, id).toBeLessThan(radio!.y);
  }
});

test('on a phone held sideways, the title clears the radio', async ({ page }) => {
  await page.setViewportSize({ width: 740, height: 360 });
  for (const [id] of MAIN) {
    await ready(page, `/${id}`);
    const [title, radio] = [await page.locator('h1').boundingBox(), await page.locator('#radio').boundingBox()];
    expect(title!.y + title!.height, id).toBeLessThan(radio!.y);
  }
});

test('scrolling down folds it into a bar, and the top brings it back', async ({ page }) => {
  for (const [id] of MAIN) {
    await ready(page, `/${id}`);
    const full = await height(page);
    await scrollTo(page, 60);
    await expect(folded(page)).toHaveCount(1);
    await expect(page.locator('#tune')).toBeHidden();
    await expect(page.locator('#knob')).toBeHidden();
    await expect.poll(() => height(page)).toBeLessThan(full * 0.65);
    for (const [other] of MAIN) await expect(page.locator(`#presets [data-preset=${other}]`)).toBeInViewport({ ratio: 1 });
    await page.waitForTimeout(500);
    await expect(folded(page), `${id} stays folded`).toHaveCount(1);
    await scrollTo(page, 0);
    await expect(folded(page)).toHaveCount(0);
    await expect.poll(() => height(page)).toBe(full);
  }
});

test('a section opened from the bar starts at the top with the whole radio', async ({ page }) => {
  await ready(page, '/projects');
  await scrollTo(page, 900);
  await expect(folded(page)).toHaveCount(1);
  await page.locator('#presets [data-preset=research]').click();
  await isPage(page, 'research', 97.3);
  await expect(folded(page)).toHaveCount(0);
  // Going back returns to the place, and to the bar.
  await page.goBack();
  await isPage(page, 'projects', 92.5);
  await expect.poll(async () => (await reading(page)).scroll).toBeGreaterThan(800);
  await expect(folded(page)).toHaveCount(1);
});

test('turning the dial to another station opens that section', async ({ page }) => {
  await ready(page, '/projects');
  await drag(page, 97.3, false);
  await page.waitForTimeout(900);
  await expect(page, 'nothing opens while it is held').toHaveURL(/projects/);
  await page.mouse.up();
  await isPage(page, 'research', 97.3);
  await expect(page.locator('h1')).toBeVisible();
  await expect(folded(page)).toHaveCount(0);
});

test('letting go near the same station stays on the page', async ({ page }) => {
  await ready(page, '/projects');
  await drag(page, 93.1);
  await expect.poll(async () => (await reading(page)).dial).toBe(92.5);
  await page.waitForTimeout(900);
  await expect(page).toHaveURL(/projects/);
});

test('keys tune from a section too, and the dial keeps focus', async ({ page }) => {
  await ready(page, '/about');
  await page.locator('#tune').focus();
  await page.keyboard.press('PageUp');
  await isPage(page, 'projects', 92.5);
  await expect(page.locator('#tune')).toBeFocused();
});

test('a hidden station found from a section opens on the home page', async ({ page }) => {
  await ready(page, '/about');
  await drag(page, 90.3);
  await expect(page).toHaveURL(/\/$/);
  await expectTuned(page, 'blackout', 90.3);
});

test('without scripts, sections have the bar', async ({ browser }) => {
  const page = await (await browser.newContext({ javaScriptEnabled: false })).newPage();
  await page.goto('/projects');
  await expect(folded(page)).toHaveCount(1);
  await expect(page.locator('#presets a').first()).toBeVisible();
  await page.context().close();
});
