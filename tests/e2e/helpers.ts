import { expect, type Page } from '@playwright/test';

export const MAIN = [
  ['about', 88], ['projects', 92.5], ['research', 97.3], ['resume', 101.1], ['contact', 105.9],
] as const;

/** Everything a visitor could read the frequency from. */
export async function reading(page: Page) {
  return page.evaluate(() => {
    const tune = document.querySelector<HTMLInputElement>('#tune')!;
    const knob = new DOMMatrix(getComputedStyle(document.querySelector('#knob .turn')!).transform);
    const cards = [...document.querySelectorAll<HTMLElement>('[data-card]')].filter((c) => c.checkVisibility({ visibilityProperty: true }));
    return {
      dial: +tune.value,
      spoken: tune.getAttribute('aria-valuetext'),
      knob: (Math.atan2(knob.b, knob.a) * 180) / Math.PI,
      scroll: scrollY,
      cards: cards.map((c) => c.dataset.card),
      preset: document.querySelector<HTMLElement>('#presets [aria-current]')?.dataset.preset ?? null,
    };
  });
}

/** Waits until every readout agrees that the radio is on this station. */
export async function expectTuned(page: Page, id: string, f: number) {
  await expect.poll(async () => {
    const r = await reading(page);
    return { dial: r.dial, cards: r.cards, preset: r.preset };
  }).toEqual({ dial: f, cards: [id], preset: MAIN.some(([m]) => m === id) ? id : null });
}

export const ready = async (page: Page, path = '/') => {
  await page.goto(path);
  await expect(page.locator('html[data-ready]')).toHaveCount(1);
};
