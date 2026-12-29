/** Starts the radio once, then re-binds the page around it after every navigation. */
import { mainStations } from './tuning/stations.ts';
import { createTuner } from './tuning/tuner.ts';
import type { Scene } from './scene/renderer.ts';
import { bindHome, presetLinks, showCard } from './ui/home.ts';
import { fold, keepFocusClear } from './ui/fold.ts';
import { openWhenTuned } from './ui/open-station.ts';
import { bindRadio } from './ui/radio.ts';
import { createSound } from './ui/sound.ts';

const root = document.documentElement;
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

/** Said aloud and shown under the header, then cleared. */
const notice = document.querySelector<HTMLElement>('#notice')!;
let clearNotice = 0;
export const sound = createSound(tuner, (text) => {
  notice.textContent = text;
  clearTimeout(clearNotice);
  clearNotice = window.setTimeout(() => (notice.textContent = ''), 8000);
});

/** Where the 404 page sits: nothing broadcasts here. */
const DEAD_AIR = 103.5;

let scene: Scene | null = null;
let discoveries: typeof import('./ui/discoveries.ts') | null = null;
let unbind: () => void = () => {};
let unbindFound: (() => void) | null = null;
/** Astro can announce the same page twice: after a swap, and again when the browser finishes loading. */
let bound = false;
let visits = 0;
let direction = 'load';

const tune = document.querySelector<HTMLInputElement>('#tune')!;
const sill = document.querySelector<HTMLElement>('#sill')!;
const measureSill = () => root.style.setProperty('--sill-h', `${sill.offsetHeight}px`);
new ResizeObserver(measureSill).observe(sill);

const nearScreen = new IntersectionObserver(
  (seen) => {
    for (const e of seen) {
      if (!e.isIntersecting) continue;
      nearScreen.unobserve(e.target);
      import('./ui/figures.ts').then((m) => m.startFigure(e.target as HTMLElement), () => {}); // Without it, the drawing just stays still.
    }
  },
  { rootMargin: '400px' },
);

function bindStation(id: string) {
  tuner.stop();
  const to = mainStations.find((s) => s.id === id)?.f ?? DEAD_AIR;
  if (visits === 0) tuner.set(to, 'route');
  else tuner.glideTo(to, 'route');
  for (const a of presetLinks()) {
    if (a.dataset.preset === id) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  }
  // The glide to this station carries on if the visitor leaves early.
  unbind = openWhenTuned(tuner, id);
  tune.setAttribute('aria-description', 'Resting on another station opens its page.');
  for (const f of document.querySelectorAll('[data-figure]')) nearScreen.observe(f);
  document.querySelector<HTMLElement>('[data-copy]')?.addEventListener('click', async (e) => {
    const said = document.querySelector<HTMLElement>('[data-copied]')!;
    try {
      await navigator.clipboard.writeText((e.currentTarget as HTMLElement).dataset.copy!);
      said.textContent = 'Copied.';
    } catch {
      said.textContent = 'Your browser blocked copying. Select the address above instead.';
    }
  });
}

/** The hidden stations need the scene. Either it or the page can be ready first, so both ask, and only one may win. */
function bindFound() {
  if (!unbindFound && root.dataset.view === 'home' && scene && discoveries) unbindFound = discoveries.bindDiscoveries(tuner, scene, sound);
}

/** Moves focus to the station's button. Coming from dead air, that means waiting for the station. */
function focusCard(): () => void {
  let done = false;
  const stop = tuner.subscribe(() => {
    const key = document.querySelector<HTMLElement>('[data-card]:not([hidden]) :is(.key, button, input)');
    if (done || !key) return;
    done = true;
    if (document.activeElement === document.body) key.focus({ preventScroll: true });
    queueMicrotask(() => stop());
  });
  return stop;
}

function bindPage() {
  if (bound) return;
  bound = true;
  const home = root.dataset.view === 'home';
  const back = direction === 'traverse' || (visits === 0 && scrollY > 2);
  if (home) {
    tune.removeAttribute('aria-description');
    unbind = bindHome(tuner, back);
  } else bindStation(root.dataset.station!);
  fold(false);
  scene?.setMode(home ? 'home' : 'page');
  if (visits++ > 0 && !location.hash) {
    if (home) {
      const [leave, stopWaiting] = [unbind, focusCard()];
      unbind = () => (stopWaiting(), leave());
    }
    // Someone who tuned here with the dial can carry on tuning.
    else if (document.activeElement !== tune) document.querySelector<HTMLElement>('h1')?.focus({ preventScroll: true });
  }
  bindFound();
  root.dataset.ready = '';
}

document.addEventListener('astro:before-preparation', (e) => {
  direction = e.navigationType;
});
document.addEventListener('astro:before-swap', () => {
  unbind();
  unbindFound?.();
  unbindFound = null;
  unbind = () => {};
  bound = false;
});
// The swap clears everything we wrote on <html>, so write it again before the new page is painted.
document.addEventListener('astro:after-swap', () => {
  sound.paint();
  fold(false);
  measureSill();
  if (root.dataset.view === 'home') showCard(tuner.get());
  scene?.relight();
  scene?.setMode(root.dataset.view === 'home' ? 'home' : 'page');
});
document.addEventListener('astro:page-load', bindPage);
document.addEventListener('focusin', keepFocusClear);
addEventListener('scroll', () => fold(bound && !still.matches), { passive: true });

/** Places where a pointer means something else than touching the window. */
const furniture = 'a, button, input, .card, .radio, .sheet, .top';
const onGlass = (e: Event) => !(e.target as Element).closest?.(furniture);

document.addEventListener('click', (e) => {
  if (onGlass(e)) scene?.tap(e.clientX, e.clientY, tuner.get().station?.id === 'blackout');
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
  discoveries = await import('./ui/discoveries.ts');
  scene = createScene(document.querySelector<HTMLCanvasElement>('#sky')!, tuner);
  bindFound();
  sound.prepare();
});
