import { createTuner } from './tuning/tuner.ts';
import { bindRadio } from './ui/radio.ts';
import { bindHome } from './ui/home.ts';
import type { Scene } from './scene/renderer.ts';

const still = matchMedia('(prefers-reduced-motion: reduce)');

export const tuner = createTuner({
  reducedMotion: () => still.matches,
  now: () => performance.now(),
  raf: (cb) => requestAnimationFrame(cb),
  caf: (id) => cancelAnimationFrame(id),
  later: (cb, ms) => {
    const id = setTimeout(cb, ms);
    return () => clearTimeout(id);
  },
});

bindRadio(tuner);

// The card area ends where the radio begins, whatever size the radio is.
const sill = document.querySelector<HTMLElement>('#sill')!;
new ResizeObserver(() => document.documentElement.style.setProperty('--sill-h', `${sill.offsetHeight + 26}px`)).observe(sill);

if (document.documentElement.dataset.view === 'home') bindHome(tuner);
document.documentElement.dataset.ready = '';

let scene: Scene | null = null;

/** Places where a pointer means something else than touching the window. */
const furniture = 'a, button, input, .card, .radio, .sheet, .top';
const onGlass = (e: Event) => !(e.target as Element).closest?.(furniture);

document.addEventListener('click', (e) => {
  if (onGlass(e)) scene?.tap(e.clientX, e.clientY);
});
document.addEventListener(
  'pointermove',
  (e) => {
    if (onGlass(e)) scene?.wipe(e.clientX, e.clientY);
  },
  { passive: true },
);

// Words first: the city loads once the page is readable.
const whenIdle = window.requestIdleCallback ?? ((cb: () => void) => setTimeout(cb, 200));
whenIdle(async () => {
  const { createScene } = await import('./scene/renderer.ts');
  scene = createScene(document.querySelector<HTMLCanvasElement>('#sky')!, tuner);
});
