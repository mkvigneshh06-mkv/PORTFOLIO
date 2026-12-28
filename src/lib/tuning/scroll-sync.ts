import type { Tuner } from './tuner.ts';
import { freqToProgress, progressToFreq } from './tuning.ts';

/**
 * Ties the home page's scroll to the dial, both ways.
 *
 * The travel is measured against the tallest viewport (100lvh), not innerHeight.
 * A phone's address bar changes innerHeight mid-scroll, and that must not retune the radio.
 *
 * `keepScroll` is for Back and refresh: the browser has put the scroll back, so the dial follows it.
 */
export function bindScroll(tuner: Tuner, run: HTMLElement, keepScroll: boolean): () => void {
  const ruler = document.createElement('div');
  ruler.style.cssText = 'position:absolute;top:0;width:0;height:100vh;height:100lvh;visibility:hidden;pointer-events:none';
  document.body.append(ruler);

  const measure = () => Math.max(1, run.offsetHeight - ruler.offsetHeight);
  let room = measure();
  /** Where we last put the scroll ourselves, so its event isn't mistaken for the visitor. */
  let own = -1;

  const follow = () => {
    scrollTo(0, Math.round(freqToProgress(tuner.get().freq) * room));
    own = scrollY;
  };
  const onScroll = () => {
    if (own >= 0 && Math.abs(scrollY - own) < 2) return;
    own = -1;
    tuner.set(progressToFreq(scrollY / room), 'scroll');
  };
  const onResize = () => {
    const now = measure();
    if (now === room) return;
    room = now;
    follow();
  };

  if (keepScroll) {
    own = scrollY;
    tuner.set(progressToFreq(scrollY / room), 'route');
  }
  let first = keepScroll;
  const stop = tuner.subscribe((s) => {
    if (s.input !== 'scroll' && !first) follow();
    first = false;
  });
  addEventListener('scroll', onScroll, { passive: true });
  addEventListener('resize', onResize);
  return () => {
    stop();
    removeEventListener('scroll', onScroll);
    removeEventListener('resize', onResize);
    ruler.remove();
  };
}
