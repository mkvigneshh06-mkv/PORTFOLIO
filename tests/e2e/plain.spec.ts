import { test, expect } from '@playwright/test';

const pages = ['/about', '/projects', '/research', '/resume', '/contact'];
const titles = ['Good evening.', 'Things I’ve built', 'Still awake, still asking', 'The short version', 'You made it to morning'];

test.use({ javaScriptEnabled: false });

for (const path of pages) {
  test(`${path} is a complete page without JavaScript`, async ({ page }) => {
    const res = await page.goto(path);
    expect(res!.status()).toBe(200);
    await expect(page.locator('h1')).toHaveCount(1);
    await expect(page.locator('h1')).toBeVisible();
    expect((await page.locator('meta[name=description]').getAttribute('content'))!.length).toBeGreaterThan(40);
    await expect(page.locator('link[rel=canonical]')).toHaveCount(1);
    await expect(page.locator('meta[property="og:image"]')).toHaveCount(1);
  });
}

test('every page has its own title', async ({ request }) => {
  const seen = await Promise.all(
    ['/', ...pages].map(async (p) => (await (await request.get(p)).text()).match(/<title>(.*?)<\/title>/)![1]),
  );
  expect(new Set(seen).size).toBe(seen.length);
});

test('home shows all five stations and links to them', async ({ page }) => {
  await page.goto('/');
  for (const t of titles) await expect(page.getByRole('heading', { name: t })).toBeVisible();
  for (const p of pages) await expect(page.locator(`main a[href="${p}"]`).first()).toBeVisible();
  await expect(page.getByRole('switch')).toHaveCount(0);
  await expect(page.getByRole('slider')).toHaveCount(0);
});

test('research and resume are one click away from every page', async ({ page }) => {
  for (const p of ['/', ...pages, '/nowhere']) {
    await page.goto(p);
    await expect(page.locator('header a[href="/research"]')).toBeVisible();
    await expect(page.locator('header a[href="/resume"]')).toBeVisible();
  }
});

test('the resume PDF can be viewed and downloaded', async ({ page, request }) => {
  await page.goto('/resume');
  await expect(page.getByRole('link', { name: 'View PDF' })).toHaveAttribute('href', '/MK_Vignesh_Resume.pdf');
  await expect(page.getByRole('link', { name: 'Download PDF' })).toHaveAttribute('download', /.+/);
  const pdf = await request.get('/MK_Vignesh_Resume.pdf');
  expect(pdf.status()).toBe(200);
  expect((await pdf.body()).subarray(0, 4).toString()).toBe('%PDF');
});

test('an unknown address is dead air', async ({ page }) => {
  const res = await page.goto('/nowhere');
  expect(res!.status()).toBe(404);
  await expect(page.locator('h1')).toHaveText('Dead air');
});
