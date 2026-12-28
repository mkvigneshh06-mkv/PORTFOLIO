// Renders every station to a WAV file and measures it.
// node scripts/render-audio.mjs [folder] [seconds=30]
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { stripTypeScriptTypes } from 'node:module';
import { chromium } from '@playwright/test';

const dir = process.argv[2] ?? '.impeccable/review/audio';
const seconds = +(process.argv[3] ?? 30);
const ids = ['about', 'projects', 'research', 'resume', 'contact', 'blackout', 'night-shift', 'spot-the-leak', 'static'];
await mkdir(dir, { recursive: true });
const browser = await chromium.launch({ channel: 'chrome' });
const context = await browser.newContext();
await context.route('http://audio.test/**', async (route) => {
  const path = new URL(route.request().url()).pathname;
  if (path === '/') return route.fulfill({ contentType: 'text/html', body: '<!doctype html>' });
  route.fulfill({ contentType: 'text/javascript', body: stripTypeScriptTypes(await readFile(`src${path}`, 'utf8')) });
});
const results = await Promise.all(ids.map(async (id) => {
  const page = await context.newPage();
  page.on('pageerror', (e) => console.log(id, e.message));
  await page.goto('http://audio.test/');
  const m = await page.evaluate(async ([id, seconds]) => {
    const { renderStation } = await import('/lib/audio/offline.ts');
    const { l, r, wl, wr, rate } = await renderStation(id, seconds);
    let peak = 0, bad = 0, sum = 0, side = 0, mid = 0;
    let quiet = 0, longest = 0;
    const block = Math.floor(rate * 0.1);
    const loud = [];
    for (let i = 0; i < l.length; i += block) {
      let e = 0, w = 0;
      for (let j = i; j < Math.min(l.length, i + block); j++) {
        if (!Number.isFinite(l[j]) || !Number.isFinite(r[j])) bad++;
        peak = Math.max(peak, Math.abs(l[j]), Math.abs(r[j]));
        e += l[j] ** 2 + r[j] ** 2;
        w += wl[j] ** 2 + wr[j] ** 2;
        mid += (l[j] + r[j]) ** 2;
        side += (l[j] - r[j]) ** 2;
      }
      sum += e;
      loud.push(w / (2 * block));
      quiet = Math.sqrt(e / (2 * block)) < 0.001 ? quiet + 0.1 : 0;
      longest = Math.max(longest, quiet);
    }
    const heard = loud.filter((x) => x > 1e-6);
    // Energy in four bands, from evenly spaced slices.
    const bands = [0, 0, 0, 0];
    const N = 2048;
    for (let s = 0; s < 60; s++) {
      const at = Math.floor((s / 60) * (l.length - N));
      for (let k = 1; k < N / 2; k += k < 64 ? 1 : 7) {
        let re = 0, im = 0;
        for (let n = 0; n < N; n++) {
          const v = l[at + n] * (0.5 - 0.5 * Math.cos((2 * Math.PI * n) / N));
          re += v * Math.cos((2 * Math.PI * k * n) / N);
          im -= v * Math.sin((2 * Math.PI * k * n) / N);
        }
        const f = (k * rate) / N;
        bands[f < 150 ? 0 : f < 600 ? 1 : f < 3000 ? 2 : 3] += (re * re + im * im) * (k < 64 ? 1 : 7);
      }
    }
    const all = bands.reduce((a, b) => a + b);
    const pcm = new Int16Array(l.length * 2);
    for (let i = 0; i < l.length; i++) {
      pcm[i * 2] = l[i] * 32767;
      pcm[i * 2 + 1] = r[i] * 32767;
    }
    let s = '';
    const bytes = new Uint8Array(pcm.buffer);
    for (let i = 0; i < bytes.length; i += 32768) s += String.fromCharCode(...bytes.subarray(i, i + 32768));
    const db = (x) => 10 * Math.log10(x);
    return { peak: 2 * db(peak), loud: db(heard.reduce((a, b) => a + b, 0) / heard.length), bad, gap: longest, width: side / mid, bands: bands.map((b) => Math.round((b / all) * 100)), rate, wav: btoa(s) };
  }, [id, seconds]);
  const data = Buffer.from(m.wav, 'base64');
  const head = Buffer.alloc(44);
  head.write('RIFF', 0); head.writeUInt32LE(36 + data.length, 4); head.write('WAVEfmt ', 8);
  head.writeUInt32LE(16, 16); head.writeUInt16LE(1, 20); head.writeUInt16LE(2, 22);
  head.writeUInt32LE(m.rate, 24); head.writeUInt32LE(m.rate * 4, 28); head.writeUInt16LE(4, 32); head.writeUInt16LE(16, 34);
  head.write('data', 36); head.writeUInt32LE(data.length, 40);
  await writeFile(`${dir}/${id}.wav`, Buffer.concat([head, data]));
  return { id, ...m };
}));
await browser.close();

const music = results.filter((r) => r.id !== 'static');
const spread = Math.max(...music.map((r) => r.loud)) - Math.min(...music.map((r) => r.loud));
for (const r of results) console.log(`${r.id.padEnd(14)} peak ${r.peak.toFixed(1)} dBFS  loudness ${r.loud.toFixed(1)}  longest gap ${r.gap.toFixed(1)}s  width ${r.width.toFixed(2)}  low/warm/mid/high ${r.bands.join('/')}%`);
const wrong = [
  ...results.filter((r) => r.peak > -1).map((r) => `${r.id} is louder than -1 dBFS`),
  ...results.filter((r) => r.bad).map((r) => `${r.id} has ${r.bad} invalid samples`),
  ...music.filter((r) => r.gap > 2).map((r) => `${r.id} goes silent for ${r.gap.toFixed(1)}s`),
  ...(spread > 3 ? [`stations differ by ${spread.toFixed(1)} dB`] : []),
];
console.log(wrong.length ? `FAIL: ${wrong.join('; ')}` : `PASS: stations within ${spread.toFixed(1)} dB of each other`);
process.exitCode = wrong.length ? 1 : 0;
