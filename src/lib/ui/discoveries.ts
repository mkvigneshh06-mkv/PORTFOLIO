/** The three hidden stations. */
import { arrangement } from '../audio/theme.ts';
import { FIXED, LEAK, SCRIPT, SOLVED } from '../leak.ts';
import type { Scene } from '../scene/renderer.ts';
import type { Tuner } from '../tuning/tuner.ts';
import type { Sound } from './sound.ts';

const row = (...on: number[]) => Array.from({ length: 16 }, (_, i) => on.includes(i));
/** Kept between pages, so the beat is still there when you come back. */
const pattern = [row(0, 8, 10), row(2, 6, 10, 14), row(0, 3, 6, 8), row(4, 12)];

function blackout(card: HTMLElement, scene: Scene) {
  const button = card.querySelector<HTMLElement>('[data-lights]')!;
  const told = card.querySelector<HTMLElement>('[data-told]')!;
  const show = () => {
    const n = scene.dark();
    const all = scene.darkness() > 0.995;
    button.textContent = all ? 'Lights on' : 'Lights out';
    told.textContent = all ? 'Every light is off. That’s the Milky Way.' : n ? `${n} ${n === 1 ? 'building is' : 'buildings are'} dark.` : '';
  };
  button.addEventListener('click', () => scene.setAllLights(scene.darkness() > 0.995));
  show();
  return scene.onLights(show);
}

function nightShift(card: HTMLElement, tuner: Tuner, sound: Sound) {
  const beat = card.querySelector<HTMLElement>('[data-beat]')!;
  const pads = [...beat.querySelectorAll<HTMLButtonElement>('[data-pad]')];
  const muted = card.querySelector<HTMLElement>('[data-muted]')!;
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const paint = () => pads.forEach((p, i) => p.setAttribute('aria-pressed', String(pattern[i >> 4][i % 16])));

  beat.addEventListener('click', (e) => {
    const i = pads.indexOf((e.target as Element).closest('button')!);
    if (i < 0) return;
    pattern[i >> 4][i % 16] = !pattern[i >> 4][i % 16];
    paint();
    rove(pads[i]);
  });
  card.querySelector('[data-clear-beat]')!.addEventListener('click', () => {
    for (const r of pattern) r.fill(false);
    paint();
  });
  card.querySelector('fieldset')!.addEventListener('change', (e) => {
    beat.dataset.show = (e.target as HTMLInputElement).value;
    rove(pads[+beat.dataset.show * 16]);
  });

  // One Tab stop for the whole grid, then arrow keys. Works for one row of sixteen or four of four.
  const rove = (to: HTMLButtonElement) => pads.forEach((p) => (p.tabIndex = p === to ? 0 : -1));
  beat.addEventListener('keydown', (e) => {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    const from = document.activeElement as HTMLButtonElement;
    const seen = pads.filter((p) => p.offsetParent);
    const at = seen.indexOf(from);
    if (at < 0) return;
    const across = seen.filter((p) => p.offsetTop === seen[0].offsetTop).length;
    const by = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: across, ArrowUp: -across }[e.key];
    const to = e.key === 'Home' ? seen[0] : e.key === 'End' ? seen.at(-1) : by ? seen[at + by] : undefined;
    if (by || to) e.preventDefault();
    if (!to) return;
    rove(to);
    to.focus();
  });

  const pace = 60000 / arrangement('night-shift').bpm / 4;
  let lit = -1;
  const beatOn = () => {
    const engine = sound.engine();
    engine?.setPattern(pattern);
    const playing = engine?.state() === 'on';
    muted.hidden = playing;
    if (still.matches) return;
    const now = playing ? engine!.step() : Math.floor(performance.now() / pace) % 16;
    if (now === lit) return;
    lit = now;
    pads.forEach((p, i) => p.classList.toggle('now', i % 16 === now));
  };
  // The light only runs along the grid while someone can see it.
  let timer = 0;
  const attend = () => {
    const seen = tuner.get().station?.id === 'night-shift' && !document.hidden;
    if (seen === timer > 0) return;
    clearInterval(timer);
    timer = seen ? window.setInterval(beatOn, 40) : 0;
    if (seen) beatOn();
  };
  const stopAttending = tuner.subscribe(attend);
  document.addEventListener('visibilitychange', attend);
  paint();
  return () => {
    stopAttending();
    document.removeEventListener('visibilitychange', attend);
    clearInterval(timer);
  };
}

function spotTheLeak(card: HTMLElement) {
  const lines = [...card.querySelectorAll<HTMLElement>('[data-line]')];
  const told = card.querySelector<HTMLElement>('[data-told]')!;
  const again = card.querySelector<HTMLElement>('[data-again]')!;
  const write = (code: string[]) => lines.forEach((l, i) => (l.firstElementChild!.textContent = code[i]));
  const question = told.textContent!;
  let solved = false;
  lines.forEach((line, i) =>
    line.addEventListener('click', () => {
      if (solved) return;
      for (const l of lines) delete l.dataset.tried;
      if (i !== LEAK) {
        line.dataset.tried = '';
        told.textContent = SCRIPT[i].why;
        return;
      }
      solved = true;
      write(FIXED);
      for (const n of [LEAK, LEAK + 1]) lines[n].dataset.fixed = '';
      told.textContent = SOLVED;
      again.hidden = false;
    }),
  );
  again.addEventListener('click', () => {
    solved = false;
    write(SCRIPT.map((l) => l.code));
    for (const l of lines) delete l.dataset.fixed;
    told.textContent = question;
    again.hidden = true;
    lines[0].focus();
  });
}

export function bindDiscoveries(tuner: Tuner, scene: Scene, sound: Sound): () => void {
  const card = (id: string) => document.querySelector<HTMLElement>(`[data-card=${id}]`)!;
  const undo = [blackout(card('blackout'), scene), nightShift(card('night-shift'), tuner, sound)];
  spotTheLeak(card('spot-the-leak'));
  return () => undo.forEach((fn) => fn());
}
