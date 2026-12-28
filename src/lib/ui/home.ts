import type { Tuner } from '../tuning/tuner.ts';
import { stations } from '../tuning/stations.ts';
import { bindScroll } from '../tuning/scroll-sync.ts';
import { spoken } from './radio.ts';

export const presetLinks = () => [...document.querySelectorAll<HTMLAnchorElement>('#presets a')];

/** Everything that only happens on the tuning view. Returns a function that undoes it. */
export function bindHome(tuner: Tuner, keepScroll: boolean): () => void {
  const cards = [...document.querySelectorAll<HTMLElement>('[data-card]')];
  const lost = document.querySelector<HTMLElement>('#lost')!;
  const announce = document.querySelector<HTMLElement>('#announce')!;
  const presets = presetLinks();
  const undo = new AbortController();

  const stopCards = tuner.subscribe((s) => {
    const heard = s.signal > 0.05 ? s.station!.id : null;
    for (const c of cards) {
      c.hidden = c.dataset.card !== heard;
      if (!c.hidden) c.style.setProperty('--signal', s.signal.toFixed(3));
    }
    lost.hidden = heard !== null;
    for (const a of presets) {
      if (a.dataset.preset === heard) a.setAttribute('aria-current', 'true');
      else a.removeAttribute('aria-current');
    }
  });
  const stopScroll = bindScroll(tuner, document.querySelector<HTMLElement>('#run')!, keepScroll);

  for (const a of presets) {
    a.addEventListener(
      'click',
      (e) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
        e.preventDefault();
        const to = stations.find((s) => s.id === a.dataset.preset)!;
        tuner.glideTo(to.f, 'preset');
        announce.textContent = spoken({ freq: to.f, station: to, signal: 1, input: 'preset' });
      },
      { signal: undo.signal },
    );
  }

  return () => {
    stopCards();
    stopScroll();
    undo.abort();
    tuner.stop();
  };
}
