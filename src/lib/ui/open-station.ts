import { navigate } from 'astro:transitions/client';
import type { Tuner } from '../tuning/tuner.ts';

/** How long the radio must rest on a station before it opens. Keys get longer, so you can step past one. */
const REST = { key: 1200, other: 350 };

/**
 * On a section's page, tuning to another station opens that section.
 * Hidden stations have no page of their own, so they open on the home page, which keeps the frequency.
 */
export function openWhenTuned(tuner: Tuner, current: string): () => void {
  let timer = 0;
  const go = () => {
    const s = tuner.get();
    if (!s.station || s.signal <= 0.05 || s.station.id === current) return;
    // Still in the visitor's hand: wait for them to let go.
    if (document.querySelector('#radio.held')) return void (timer = window.setTimeout(go, REST.other));
    navigate(s.station.hidden ? '/' : `/${s.station.id}`);
  };
  const stop = tuner.subscribe((s) => {
    clearTimeout(timer);
    if (s.input === 'route') return;
    timer = window.setTimeout(go, s.input === 'key' ? REST.key : REST.other);
  });
  return () => {
    clearTimeout(timer);
    stop();
  };
}
