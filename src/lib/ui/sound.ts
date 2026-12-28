/** The sound switch. Off until someone uses it; the choice is remembered on this device only. */
import type { AudioEngine } from '../audio/engine.ts';
import type { Tuner } from '../tuning/tuner.ts';

const KEY = 'night-radio-sound';
const recall = () => {
  try {
    return localStorage.getItem(KEY) === 'on';
  } catch {
    return false;
  }
};
const remember = (on: boolean) => {
  try {
    localStorage.setItem(KEY, on ? 'on' : 'off');
  } catch {
    // Storage is blocked. The switch still works for this visit.
  }
};

export interface Sound {
  /** Writes the switch's state. Needed after each page change, because the header is new. */
  paint(): void;
  /** Fetch the player early, so the first click can start it at once. */
  prepare(): void;
  engine(): AudioEngine | null;
}

export function createSound(tuner: Tuner, say: (text: string) => void): Sound {
  let engine: AudioEngine | null = null;
  let loading: Promise<AudioEngine> | null = null;
  let waiting = recall();

  const load = () =>
    (loading ??= import('../audio/engine.ts').then(
      ({ createEngine }) => {
        engine = createEngine(paint);
        tuner.subscribe(engine.follow);
        return engine;
      },
      (failed) => {
        loading = null;
        throw failed;
      },
    ));

  function paint() {
    const on = engine?.state() === 'on';
    const b = document.querySelector<HTMLElement>('#sound');
    if (!b) return;
    b.setAttribute('aria-checked', String(on));
    b.querySelector('[data-onoff]')!.textContent = on ? 'on' : 'off';
  }

  async function turn(on: boolean, asked: boolean) {
    waiting = false;
    const e = engine ?? (await load().catch(() => null));
    if (!e) {
      if (asked) say('The sound didn’t load. Reload the page to try again.');
      return;
    }
    if (!on) {
      remember(false);
      return e.disable();
    }
    const started = await e.enable();
    if (started) remember(true);
    else if (asked) say(window.AudioContext ? 'Your browser blocked the sound. Try the switch again.' : 'Sound isn’t available in this browser.');
    paint();
  }

  document.addEventListener('click', (e) => {
    if ((e.target as Element).closest?.('#sound')) turn(engine?.state() !== 'on', true);
    else if (waiting) turn(true, false);
  });

  return { paint, prepare: () => void load().catch(() => {}), engine: () => engine };
}
