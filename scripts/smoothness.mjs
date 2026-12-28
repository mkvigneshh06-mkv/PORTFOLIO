// Frame times while the dial sweeps the whole night, with the processor slowed down.
// node scripts/smoothness.mjs [slowdown=4]   Needs the preview server on BASE.
import { chromium } from '@playwright/test';
const slow = +(process.argv[2] ?? 4);
const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-gpu', '--use-angle=d3d11'] });
for (const [w, h, scale] of [[360, 740, 2.6], [1280, 800, 1]]) {
  const page = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: scale });
  const cdp = await page.context().newCDPSession(page);
  await page.goto(process.env.BASE ?? 'http://localhost:4329');
  await page.waitForSelector('#scene[data-drawn]', { state: 'attached' });
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: slow });
  await page.waitForTimeout(2500);
  const ms = await page.evaluate(async () => {
    const room = document.documentElement.scrollHeight - innerHeight;
    const out = [];
    const t0 = performance.now();
    let last = t0;
    await new Promise((done) => {
      requestAnimationFrame(function step(t) {
        out.push(t - last);
        last = t;
        const p = (t - t0) / 8000;
        scrollTo(0, room * Math.min(1, p));
        p < 1 ? requestAnimationFrame(step) : done();
      });
    });
    return out.slice(2).sort((a, b) => a - b);
  });
  const at = (q) => ms[Math.floor(ms.length * q)].toFixed(1);
  console.log(`${w}x${h} at ${slow}x slowdown: median ${at(0.5)}ms, 95th ${at(0.95)}ms, worst ${at(0.999)}ms, ${ms.length} frames`);
  await page.close();
}
await browser.close();
