/** Renders one station without a speaker, for scripts/render-audio.mjs. Not part of the site. */
import { blendAt } from '../scene/blend.ts';
import { stations } from '../tuning/stations.ts';
import { createMixer } from './mixer.ts';
import { arrangement, STEPS } from './theme.ts';
import { play } from './voices.ts';

export async function renderStation(id: string, seconds: number, rate = 44100) {
  const ctx = new OfflineAudioContext(2, seconds * rate, rate);
  const mix = createMixer(ctx);
  if (id === 'static') {
    mix.air(0, 2, 0);
  } else {
    const song = arrangement(id);
    const channel = mix.channel(song);
    channel.level(1, 0);
    mix.air(1, 0, 0);
    mix.rain(blendAt(stations.find((s) => s.id === id)!.f).state.rain, 0);
    const step = 60 / song.bpm / 4;
    for (let pos = 0; pos * step < seconds; pos++) {
      const pass = Math.floor(pos / STEPS) % 2;
      for (const e of song.events)
        if (e.bar * 16 + e.step === pos % STEPS && (e.pass === undefined || e.pass === pass)) play(ctx, channel, e.voice, pos * step + 0.02, e.len * step, e.midi, e.vel);
    }
  }
  const out = await ctx.startRendering();
  // Loudness roughly as an ear weighs it: less bass, a little more top.
  const ear = new OfflineAudioContext(2, out.length, rate);
  const src = ear.createBufferSource();
  src.buffer = out;
  const hp = new BiquadFilterNode(ear, { type: 'highpass', frequency: 80, Q: 0.5 });
  const shelf = new BiquadFilterNode(ear, { type: 'highshelf', frequency: 1500, gain: 4 });
  src.connect(hp).connect(shelf).connect(ear.destination);
  src.start();
  const weighed = await ear.startRendering();
  return { l: out.getChannelData(0), r: out.getChannelData(1), wl: weighed.getChannelData(0), wr: weighed.getChannelData(1), rate };
}
