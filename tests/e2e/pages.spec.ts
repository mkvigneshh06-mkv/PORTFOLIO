import { test, expect, type Page } from '@playwright/test';
import { MAIN, expectTuned, reading, ready } from './helpers.ts';

const pageAt = async (page: Page, id: string, f: number) => {
  await expect(page).toHaveURL(new RegExp(`/${id}/?$`));
  await expect(page.locator('h1')).toBeVisible();
  await expect.poll(async () => {
    const r = await reading(page);
    return { dial: r.dial, preset: r.preset };
  }).toEqual({ dial: f, preset: id });
};

test('opening a station and going back returns to the same place', async ({ page }) => {
  await ready(page);
  await page.locator('#presets [data-preset=research]').click();
  await expectTuned(page, 'research', 97.3);
  // The dial rounds to 0.1, so it reads 97.3 a moment before the glide has finished.
  let scroll = -1;
  await expect.poll(async () => {
    const was = scroll;
    scroll = (await reading(page)).scroll;
    return scroll - was;
  }, { intervals: [500] }).toBe(0);
  await page.getByRole('link', { name: 'Read the research' }).click();
  await pageAt(page, 'research', 97.3);
  await page.goBack();
  await expectTuned(page, 'research', 97.3);
  expect(Math.abs((await reading(page)).scroll - scroll)).toBeLessThanOrEqual(2);
});

test('the scene and radio are never rebuilt between pages', async ({ page }) => {
  await ready(page);
  await page.evaluate(() => {
    for (const q of ['#sky', '#radio']) (document.querySelector(q) as HTMLElement & { kept?: boolean }).kept = true;
  });
  const kept = () => page.evaluate(() => ['#sky', '#radio'].every((q) => (document.querySelector(q) as HTMLElement & { kept?: boolean }).kept));
  await page.getByRole('link', { name: 'Read about me' }).click();
  await pageAt(page, 'about', 88);
  await page.locator('#presets [data-preset=projects]').click();
  await pageAt(page, 'projects', 92.5);
  await page.locator('header a[href="/resume"]').click();
  await pageAt(page, 'resume', 101.1);
  expect(await kept()).toBe(true);
});

test('scrolling a station page never changes the station', async ({ page }) => {
  await ready(page, '/research');
  await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
  await page.waitForTimeout(1200);
  expect((await reading(page)).dial).toBe(97.3);
  expect((await reading(page)).scroll).toBeGreaterThan(200);
});

for (const [id, f] of MAIN) {
  test(`/${id} works by direct link and refresh`, async ({ page }) => {
    await ready(page, `/${id}`);
    await pageAt(page, id, f);
    await page.reload();
    await pageAt(page, id, f);
  });
}

test('two quick taps end on the last one', async ({ page }) => {
  await ready(page, '/about');
  await page.evaluate(() => {
    document.querySelector<HTMLElement>('#presets [data-preset=projects]')!.click();
    setTimeout(() => document.querySelector<HTMLElement>('#presets [data-preset=contact]')!.click(), 60);
  });
  await pageAt(page, 'contact', 105.9);
  await page.waitForTimeout(800);
  await pageAt(page, 'contact', 105.9);
});

test('going back in the middle of a glide leaves everything in agreement', async ({ page }) => {
  await ready(page, '/about');
  await page.locator('#presets [data-preset=contact]').click();
  await expect(page).toHaveURL(/contact/);
  await page.goBack();
  await pageAt(page, 'about', 88);
  await page.waitForTimeout(1200);
  await pageAt(page, 'about', 88);
});

test('the name goes back to the radio without retuning it', async ({ page }) => {
  await ready(page, '/resume');
  await page.locator('header .name a').click();
  await expectTuned(page, 'resume', 101.1);
  expect((await reading(page)).scroll).toBeGreaterThan(500);
});

test('refreshing the home page keeps the station', async ({ page }) => {
  await ready(page);
  await page.locator('#presets [data-preset=resume]').click();
  await expectTuned(page, 'resume', 101.1);
  await page.waitForTimeout(400);
  await page.reload();
  await expectTuned(page, 'resume', 101.1);
});

test('focus moves to the new page heading', async ({ page }) => {
  await ready(page);
  await page.getByRole('link', { name: 'Read about me' }).focus();
  await page.keyboard.press('Enter');
  await pageAt(page, 'about', 88);
  await expect(page.locator('h1')).toBeFocused();
});

test('Copy email puts the address on the clipboard and says so', async ({ page, context, browserName }) => {
  test.skip(browserName !== 'chromium', 'clipboard reading needs Chromium');
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await ready(page);
  await page.goto('/contact');
  await page.getByRole('button', { name: 'Copy email' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Copied' })).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe('mkvigneshh06@gmail.com');
});

for (const width of [360, 768, 1280, 1920]) {
  test(`no sideways scrolling or clipped text at ${width}px`, async ({ page }, info) => {
    test.skip(info.project.name === 'phone', 'sizes are set here');
    await page.setViewportSize({ width, height: 800 });
    for (const path of ['/', ...MAIN.map(([id]) => `/${id}`), '/nowhere']) {
      await ready(page, path);
      const bad = await page.evaluate(() => {
        const wide = document.documentElement.clientWidth;
        const out = [...document.querySelectorAll<HTMLElement>('main *, header *, #radio a')]
          .filter((e) => e.checkVisibility({ visibilityProperty: true }) && !e.closest('svg') && !e.matches('.hush, .hush *, .word'))
          .filter((e) => {
            const r = e.getBoundingClientRect();
            return r.width > 0 && (r.right > wide + 1 || r.left < -1 || (e.children.length === 0 && e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== 'inline'));
          })
          .map((e) => `${e.tagName}.${e.className}: ${e.textContent!.trim().slice(0, 40)}`);
        return { over: document.documentElement.scrollWidth - wide, out };
      });
      expect(bad, path).toEqual({ over: 0, out: [] });
    }
  });
}

// Playwright's WebKit crashed when page transitions followed each other closely, so it doesn't get them.
test('changing your mind mid-transition is safe', async ({ page }) => {
  let crashed = false;
  page.on('crash', () => (crashed = true));
  await ready(page);
  await expect(page.locator('#scene[data-drawn]')).toHaveCount(1);
  // Click the other link the moment each page arrives, eight times over.
  await page.evaluate(() => {
    let left = 8;
    const go = () => {
      if (left-- > 0) document.querySelector<HTMLElement>(location.pathname === '/' ? 'header a[href="/research"]' : 'header .name a')!.click();
    };
    document.addEventListener('astro:page-load', () => setTimeout(go, 60));
    go();
  });
  await page.waitForTimeout(3500);
  await expect(page.locator('[data-card=research] .key')).toBeVisible();
  expect(crashed).toBe(false);
});

test('the city stays in the window while a page opens', async ({ page, browser }) => {
  // Freeze the transition halfway, then look at the sky above the page.
  await page.addInitScript(() => {
    const start = document.startViewTransition?.bind(document);
    if (!start) return;
    document.startViewTransition = ((update: () => void) => {
      const t = start(update);
      t.ready.then(() => {
        for (const a of document.getAnimations()) {
          if (!(a.effect as KeyframeEffect).pseudoElement?.startsWith('::view-transition')) continue;
          a.pause();
          a.currentTime = 200;
        }
        document.documentElement.dataset.frozen = '';
      });
      return t;
    }) as typeof document.startViewTransition;
  });
  await ready(page);
  await expect(page.locator('#scene[data-drawn]')).toHaveCount(1);
  const can = await page.evaluate(() => !!document.startViewTransition && !navigator.vendor.startsWith('Apple'));
  test.skip(!can, 'this browser has no view transitions here');
  await page.waitForTimeout(900);
  const { width } = page.viewportSize()!;
  const clip = { x: 0, y: 66, width: Math.min(width, 900), height: 16 };
  const reader = await browser.newPage();
  const brightness = async () => {
    const png = (await page.screenshot({ clip })).toString('base64');
    return reader.evaluate(async (data) => {
      const image = await createImageBitmap(await (await fetch(`data:image/png;base64,${data}`)).blob());
      const pen = new OffscreenCanvas(image.width, image.height).getContext('2d')!;
      pen.drawImage(image, 0, 0);
      const { data: px } = pen.getImageData(0, 0, image.width, image.height);
      let sum = 0;
      for (let i = 0; i < px.length; i += 4) sum += px[i] + px[i + 1] + px[i + 2];
      return sum / (px.length / 4) / 3;
    }, png);
  };
  const before = await brightness();
  await page.locator('[data-card=about] .key').click({ noWaitAfter: true });
  await expect(page.locator('html[data-frozen]')).toHaveCount(1);
  const during = await brightness();
  await reader.close();
  expect(during).toBeGreaterThan(before * 0.8);
});
