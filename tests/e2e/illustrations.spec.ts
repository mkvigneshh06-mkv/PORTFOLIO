import { test, expect } from '@playwright/test';
import { ready } from './helpers.ts';

const LABEL = 'Illustration, not real data';

test('every illustration says it is one', async ({ page }) => {
  for (const [path, n] of [['/projects', 2], ['/research', 1]] as const) {
    await ready(page, path);
    await expect(page.locator('[data-figure]')).toHaveCount(n);
    for (const f of await page.locator('[data-figure]').all()) await expect(f.getByText(LABEL)).toBeVisible();
  }
});

test('the wrist tilts by keyboard and the message follows', async ({ page }) => {
  await ready(page, '/projects');
  const fig = page.locator('[data-figure=cardio]');
  await fig.scrollIntoViewIfNeeded();
  await expect(fig).toHaveAttribute('data-live', '');
  const arm = () => fig.locator('[data-arm]').getAttribute('transform');
  const before = await arm();
  await fig.getByRole('slider', { name: 'Tilt the wrist' }).focus();
  await page.keyboard.press('ArrowLeft');
  await expect(fig.locator('[data-message]')).toContainText('"z_angle": 25');
  await expect(fig.locator('[data-message]')).toContainText('"heart_rate": "sample"');
  expect(await arm()).not.toBe(before);
});

test('the wrist can be dragged', async ({ page }) => {
  await ready(page, '/projects');
  const fig = page.locator('[data-figure=cardio]');
  await fig.scrollIntoViewIfNeeded();
  await expect(fig).toHaveAttribute('data-live', '');
  const slider = fig.getByRole('slider');
  const box = (await fig.locator('[data-arm]').boundingBox())!;
  await page.mouse.move(box.x + box.width * 0.62, box.y + box.height * 0.42);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * 0.62, box.y + box.height * 0.42 + 70, { steps: 6 });
  await page.mouse.up();
  expect(+(await slider.inputValue())).toBeLessThan(20);
});

test('adding food by keyboard moves a nutrient from below to above', async ({ page }) => {
  await ready(page, '/projects');
  const fig = page.locator('[data-figure=nutrients]');
  await fig.scrollIntoViewIfNeeded();
  await expect(fig).toHaveAttribute('data-live', '');
  await fig.getByRole('button', { name: 'Clear the plate' }).click();
  const jar = fig.locator('[data-jar=a]');
  await expect(jar).toContainText('Below range');
  await fig.getByRole('button', { name: 'Add dal' }).focus();
  await page.keyboard.press('Enter');
  await page.keyboard.press('Enter');
  await expect(jar).toContainText('Within range');
  await page.keyboard.press('Enter');
  await page.keyboard.press('Enter');
  await expect(jar).toContainText('Above the limit');
});

test('the plate fills up and says so', async ({ page }) => {
  await ready(page, '/projects');
  const fig = page.locator('[data-figure=nutrients]');
  await fig.scrollIntoViewIfNeeded();
  await expect(fig).toHaveAttribute('data-live', '');
  for (let i = 0; i < 12; i++) await fig.getByRole('button', { name: 'Add rice' }).click();
  await expect(fig.getByRole('status')).toContainText('The plate is full');
});

test('choosing fewer bits redraws the curve in steps', async ({ page }) => {
  await ready(page, '/research');
  const fig = page.locator('[data-figure=bits]');
  await fig.scrollIntoViewIfNeeded();
  await expect(fig).toHaveAttribute('data-live', '');
  const curve = () => fig.locator('[data-stored]').getAttribute('d');
  await fig.getByRole('radio', { name: '4 bits' }).focus();
  const four = await curve();
  await page.keyboard.press('ArrowRight');
  await expect(fig.getByRole('radio', { name: '3 bits' })).toBeChecked();
  await expect(fig.getByText('8 possible values')).toBeVisible();
  expect(await curve()).not.toBe(four);
});

test('illustrations still work after moving between pages', async ({ page }) => {
  await ready(page, '/about');
  await page.locator('#presets [data-preset=research]').click();
  await expect(page).toHaveURL(/research/);
  await page.locator('[data-figure=bits]').scrollIntoViewIfNeeded();
  await page.getByRole('radio', { name: '3 bits' }).check();
  await expect(page.locator('[data-figure=bits]').getByText('8 possible values')).toBeVisible();
});

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false });
  test('illustrations are finished pictures with no dead controls', async ({ page }) => {
    for (const [path, n] of [['/projects', 2], ['/research', 1]] as const) {
      await page.goto(path);
      await expect(page.locator('[data-figure]')).toHaveCount(n);
      for (const f of await page.locator('[data-figure]').all()) {
        await expect(f.locator('svg').first()).toBeVisible();
        await expect(f.getByText(LABEL)).toBeVisible();
        for (const c of await f.locator('button, input').all()) await expect(c).toBeHidden();
      }
    }
  });
});

test('focused controls are never hidden behind the bars', async ({ page }) => {
  for (const path of ['/projects', '/research', '/resume', '/contact']) {
    await ready(page, path);
    const stops = await page.locator('main :is(a, button, input, pre[tabindex])').count();
    await page.locator('h1').focus();
    for (let i = 0; i < stops; i++) {
      await page.keyboard.press('Tab');
      await expect.poll(() => page.evaluate(() => {
        const e = document.activeElement!;
        if (!e.closest('main')) return true;
        const r = e.getBoundingClientRect();
        const sill = document.querySelector('#radio')!.getBoundingClientRect().top;
        const top = document.querySelector('.top')!.getBoundingClientRect().bottom;
        return r.bottom <= sill - 4 && r.top >= top ? true : `${e.outerHTML.slice(0, 80)} ${r.top}-${r.bottom} between ${top} and ${sill}`;
      }), { message: path }).toBe(true);
    }
  }
});
