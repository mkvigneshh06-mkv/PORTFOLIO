import type { Tuner, TunerState } from '../tuning/tuner.ts';
import { mainStations } from '../tuning/stations.ts';
import { detent, stepStation } from '../tuning/tuning.ts';

const DEG_PER_MHZ = 13;
const $ = <T extends Element>(q: string) => document.querySelector<T>(q)!;

export const spoken = (s: TunerState) => `${s.freq.toFixed(1)}, ${s.station?.name ?? 'static'}`;

/** Wires the dial, knob and keys to the tuner. The radio outlives page changes, so this runs once. */
export function bindRadio(tuner: Tuner): void {
  const radio = $<HTMLElement>('#radio');
  const tune = $<HTMLInputElement>('#tune');
  const knob = $<HTMLElement>('#knob');
  const mhz = $<HTMLElement>('#mhz');
  const needle = $<HTMLElement>('.needle');
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  let caught = true;

  tuner.subscribe((s) => {
    tune.value = String(s.freq);
    tune.setAttribute('aria-valuetext', spoken(s));
    mhz.textContent = s.freq.toFixed(1);
    radio.style.setProperty('--at', String((s.freq - 86) / 22));
    radio.style.setProperty('--turn', `${(s.freq - 97) * DEG_PER_MHZ}deg`);
    radio.style.setProperty('--signal', s.signal.toFixed(3));
    // The needle settles into a station with a small knock.
    if (s.signal > 0.98 && !caught && s.input !== 'route' && !still.matches)
      needle.animate([{ translate: '0' }, { translate: '2.5px' }, { translate: '-1.5px' }, { translate: '0' }], { duration: 190, easing: 'ease-out' });
    caught = s.signal > 0.98;
  });

  const letGo = () => {
    if (!radio.classList.contains('held')) return;
    radio.classList.remove('held');
    tuner.release();
  };
  const grab = () => {
    radio.classList.add('held');
    tuner.hold();
  };

  tune.addEventListener('pointerdown', () => {
    grab();
  });
  // However the drag ends, even by switching windows, the radio is let go.
  for (const end of ['pointerup', 'pointercancel', 'blur']) addEventListener(end, letGo);
  tune.addEventListener('input', () => tuner.set(detent(+tune.value), 'dial'));
  tune.addEventListener('keydown', (e) => {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    const f = tuner.get().freq;
    const nudge: Record<string, number> = { ArrowRight: 0.1, ArrowUp: 0.1, ArrowLeft: -0.1, ArrowDown: -0.1 };
    if (e.key in nudge) tuner.set(f + nudge[e.key], 'key');
    else if (e.key === 'PageUp') tuner.glideTo(stepStation(f, 1), 'key');
    else if (e.key === 'PageDown') tuner.glideTo(stepStation(f, -1), 'key');
    else if (e.key === 'Home') tuner.glideTo(mainStations[0].f, 'key');
    else if (e.key === 'End') tuner.glideTo(mainStations.at(-1)!.f, 'key');
    else return;
    e.preventDefault();
  });

  let last: number | null = null;
  let finger = -1;
  /** The knob's true position, before the detent bends it. */
  let raw = 0;
  const angle = (e: PointerEvent) => {
    const r = knob.getBoundingClientRect();
    return (Math.atan2(e.clientY - r.top - r.height / 2, e.clientX - r.left - r.width / 2) * 180) / Math.PI;
  };
  knob.addEventListener('pointerdown', (e) => {
    if (last !== null) return;
    finger = e.pointerId;
    knob.setPointerCapture(e.pointerId);
    last = angle(e);
    raw = tuner.get().freq;
    grab();
  });
  knob.addEventListener('pointermove', (e) => {
    if (last === null || e.pointerId !== finger) return;
    const now = angle(e);
    const turned = ((now - last + 540) % 360) - 180;
    last = now;
    raw = Math.min(108, Math.max(86, raw + turned / DEG_PER_MHZ));
    tuner.set(detent(raw), 'knob');
  });
  knob.addEventListener('lostpointercapture', () => {
    last = null;
    letGo();
  });
}
