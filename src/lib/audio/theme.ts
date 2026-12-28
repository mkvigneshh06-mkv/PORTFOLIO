/**
 * One theme in D natural minor, written for this site: eight bars, four chords, one melody.
 * Each station plays it with different instruments. This file only says which notes; voices.ts makes them heard.
 */
export type Voice = 'pad' | 'bass' | 'lead' | 'bright' | 'arp' | 'keys' | 'bell' | 'kick' | 'snare' | 'brush' | 'hat';
export interface NoteEvent {
  bar: number;
  /** Sixteenths into the bar. */
  step: number;
  /** Length in sixteenths. */
  len: number;
  midi: number;
  voice: Voice;
  vel: number;
  /** Heard only on odd or even times round. Left out: every time. */
  pass?: 0 | 1;
}
export interface Arrangement {
  bpm: number;
  /** How open the station's filter is, in Hz. */
  cutoff: number;
  /** Evens out the loudness between stations. */
  trim: number;
  events: NoteEvent[];
}

export const BARS = 8;
export const STEPS = BARS * 16;
const DRUMS: readonly Voice[] = ['kick', 'snare', 'brush', 'hat'];
export const isDrum = (v: Voice) => DRUMS.includes(v);

/** Two bars each: D minor, G minor, B flat, A minor. */
const CHORDS = [
  { root: 38, notes: [57, 60, 64, 65] },
  { root: 43, notes: [55, 58, 62, 65] },
  { root: 34, notes: [57, 58, 62, 65] },
  { root: 33, notes: [55, 57, 60, 64] },
];
const chordAt = (bar: number) => CHORDS[bar >> 1];

/** [bar, step, length, note] */
type Line = [number, number, number, number][];
const MELODY: Line = [
  [0, 0, 6, 69], [0, 6, 2, 67], [0, 8, 4, 65], [0, 12, 4, 64],
  [1, 0, 8, 62], [1, 10, 2, 64], [1, 12, 4, 65],
  [2, 0, 6, 67], [2, 6, 2, 70], [2, 8, 8, 69],
  [3, 2, 2, 67], [3, 4, 4, 65], [3, 8, 8, 62],
  [4, 0, 6, 65], [4, 6, 2, 67], [4, 8, 4, 69], [4, 12, 4, 72],
  [5, 0, 8, 70], [5, 10, 2, 69], [5, 12, 4, 65],
  [6, 0, 6, 67], [6, 6, 2, 64], [6, 8, 8, 60],
  [7, 2, 2, 62], [7, 4, 4, 64], [7, 8, 8, 64],
];
/** What answers it the second time round: long notes and room to breathe. */
const ANSWER: Line = [
  [0, 8, 8, 72], [1, 0, 12, 69],
  [2, 8, 6, 70], [2, 14, 2, 69], [3, 0, 12, 67],
  [4, 8, 8, 65], [5, 0, 6, 67], [5, 6, 10, 69],
  [6, 8, 4, 67], [6, 12, 4, 64], [7, 0, 14, 62],
];

const bars = <T>(fn: (bar: number) => T[]) => Array.from({ length: BARS }, (_, b) => fn(b)).flat();
const line = (notes: Line, voice: Voice, vel: number, up = 0, pass?: 0 | 1): NoteEvent[] =>
  notes.map(([bar, step, len, midi]) => ({ bar, step, len, midi: midi + up, voice, vel: vel * (step === 0 ? 1 : 0.88), pass }));
const tune = (voice: Voice, vel: number, up = 0) => [...line(MELODY, voice, vel, up, 0), ...line(ANSWER, voice, vel * 0.85, up, 1)];

const pads = (vel: number, up = 0): NoteEvent[] =>
  bars((bar) => (bar % 2 ? [] : chordAt(bar).notes.map((n) => ({ bar, step: 0, len: 32, midi: n + up, voice: 'pad' as const, vel }))));
/** Each entry: step, length, semitones above the root (12 = octave, 7 = fifth). */
const bass = (pattern: [number, number, number][], vel: number): NoteEvent[] =>
  bars((bar) => pattern.map(([step, len, up]) => ({ bar, step, len, midi: chordAt(bar).root + up, voice: 'bass' as const, vel: step === 0 ? vel : vel * 0.82 })));
const drum = (voice: Voice, steps: number[], vel: number, only: (bar: number) => boolean = () => true, pass?: 0 | 1): NoteEvent[] =>
  bars((bar) => (only(bar) ? steps.map((step) => ({ bar, step, len: 1, midi: 0, voice, vel: vel * (step % 4 === 0 ? 1 : 0.7), pass })) : []));
const arp = (order: number[], every: number, vel: number, up: number, voice: Voice = 'arp', pass?: 0 | 1): NoteEvent[] =>
  bars((bar) =>
    Array.from({ length: 16 / every }, (_, i) => {
      const pick = order[(i + (bar % 2) * 3) % order.length];
      return { bar, step: i * every, len: every, midi: chordAt(bar).notes[pick % 4] + up + (pick > 3 ? 12 : 0), voice, vel: vel * (i % 4 === 0 ? 1 : 0.72), pass };
    }),
  );
const comp = (hits: [number, number][], vel: number, pass?: 0 | 1): NoteEvent[] =>
  bars((bar) => hits.flatMap(([step, len], i) => chordAt(bar).notes.map((midi, j) => ({ bar, step, len, midi, voice: 'keys' as const, vel: vel * (i ? 0.75 : 1) * (1 - j * 0.05), pass }))));
const lastBar = (bar: number) => bar === 7;

const ARRANGEMENTS: Record<string, () => Omit<Arrangement, 'events'> & { events: NoteEvent[] }> = {
  about: () => ({
    bpm: 88, cutoff: 5200, trim: 1,
    events: [
      ...pads(0.62), ...bass([[0, 6, 0], [8, 4, 0], [14, 2, 7]], 0.8), ...tune('lead', 0.72),
      ...drum('kick', [0, 10], 0.62), ...drum('brush', [4, 12], 0.5), ...drum('hat', [2, 6, 10, 14], 0.32),
    ],
  }),
  projects: () => ({
    bpm: 100, cutoff: 9000, trim: 1,
    events: [
      ...pads(0.5), ...bass([[0, 2, 0], [2, 2, 0], [4, 2, 0], [6, 2, 12], [8, 2, 0], [10, 2, 0], [12, 2, 0], [14, 2, 12]], 0.78),
      ...tune('bright', 0.66), ...arp([0, 2, 1, 3, 4, 3, 2, 1], 2, 0.42, 12),
      ...drum('kick', [0, 8], 0.9), ...drum('kick', [6], 0.6, (b) => b % 2 === 1), ...drum('snare', [4, 12], 0.8),
      ...drum('snare', [14, 15], 0.5, lastBar), ...drum('hat', [0, 2, 4, 6, 8, 10, 12, 14], 0.36),
    ],
  }),
  research: () => ({
    bpm: 84, cutoff: 1500, trim: 1,
    events: [
      ...pads(0.7), ...pads(0.3, -12),
      ...line(ANSWER, 'bell', 0.5, 12, 0),
      ...line([[0, 4, 12, 69], [2, 4, 12, 70], [4, 4, 12, 65], [6, 4, 12, 64], [7, 8, 8, 60]], 'bell', 0.42, 12, 1),
    ],
  }),
  resume: () => ({
    bpm: 92, cutoff: 5200, trim: 1,
    events: [
      ...comp([[0, 7], [10, 5]], 0.55), ...bass([[0, 8, 0], [10, 3, 7], [14, 2, 0]], 0.66),
      ...line(MELODY.filter(([b]) => b >= 4), 'keys', 0.6, 12, 0), ...line(ANSWER, 'keys', 0.52, 12, 1),
    ],
  }),
  contact: () => ({
    bpm: 96, cutoff: 11000, trim: 1,
    events: [
      ...pads(0.55), ...pads(0.26, 12), ...bass([[0, 6, 0], [6, 2, 7], [8, 6, 0], [14, 2, 12]], 0.7), ...tune('lead', 0.58, 12),
      ...arp([0, 1, 2, 3], 4, 0.26, 12, 'bell', 1),
      ...drum('kick', [0, 8], 0.55), ...drum('brush', [4, 12], 0.42), ...drum('hat', [2, 6, 10, 14], 0.26),
    ],
  }),
  blackout: () => ({
    bpm: 84, cutoff: 1900, trim: 1,
    events: [...pads(0.6, -12), ...pads(0.34), ...line([[0, 0, 16, 74], [2, 8, 16, 70], [4, 0, 16, 77], [6, 8, 16, 72]], 'bell', 0.5, 0, 0), ...line([[1, 0, 16, 69], [3, 0, 16, 74], [5, 0, 16, 77], [6, 0, 16, 76]], 'bell', 0.5, 0, 1)],
  }),
  /** Quiet enough to leave room for the visitor's own beat. */
  'night-shift': () => ({
    bpm: 92, cutoff: 4200, trim: 1,
    events: [...pads(0.55), ...line(MELODY.filter(([b]) => b < 4), 'lead', 0.4, 0, 0), ...line(ANSWER.filter(([b]) => b >= 4), 'lead', 0.4, 0, 1)],
  }),
  'spot-the-leak': () => ({
    bpm: 92, cutoff: 3000, trim: 1,
    events: [...comp([[4, 3], [12, 3]], 0.4), ...bass([[0, 3, 0], [6, 2, 7], [8, 3, 0]], 0.68), ...arp([0, 2, 3, 1], 4, 0.34, 12, 'bell', 1), ...line(MELODY.filter(([b]) => b % 4 === 0), 'keys', 0.5, 12, 0)],
  }),
};
/** The four sounds of the Night Shift's grid. The pitched two follow the chords, so any pattern fits. */
export const BEAT: { name: string; voice: Voice; vel: number }[] = [
  { name: 'Kick', voice: 'kick', vel: 0.8 },
  { name: 'Hat', voice: 'hat', vel: 0.55 },
  { name: 'Bass', voice: 'bass', vel: 0.8 },
  { name: 'Bell', voice: 'bell', vel: 0.55 },
];
export function beatNote(voice: Voice, bar: number, step: number): number {
  const chord = chordAt(bar);
  return voice === 'bass' ? chord.root + (step % 4 === 2 ? 12 : 0) : voice === 'bell' ? chord.notes[(step >> 1) % 4] + 12 : 0;
}

/** Measured by scripts/render-audio.mjs, so every station lands at about the same loudness. */
const TRIM: Record<string, number> = { about: 0.71, projects: 0.72, research: 1.08, resume: 1.19, contact: 0.77, blackout: 1.26, 'night-shift': 1.33, 'spot-the-leak': 1.55 };

const made = new Map<string, Arrangement>();
export function arrangement(id: string): Arrangement {
  const key = id in ARRANGEMENTS ? id : 'about';
  let a = made.get(key);
  if (!a) made.set(key, (a = { ...ARRANGEMENTS[key](), trim: TRIM[key] ?? 1 }));
  return a;
}
