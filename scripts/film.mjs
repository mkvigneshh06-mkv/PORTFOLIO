// Records a click as a strip of frames: node scripts/film.mjs out-folder page selector [WxH]
// `page` has no leading slash (Git Bash rewrites those): research, or . for the home page.
import { mkdir, writeFile } from 'node:fs/promises';
import { chromium } from '@playwright/test';
const [out, path, selector, size = '1000x640'] = process.argv.slice(2);
const [width, height] = size.split('x').map(Number);
await mkdir(out, { recursive: true });
const browser = await chromium.launch({ channel: 'chrome' });
const page = await browser.newPage({ viewport: { width, height } });
await page.goto((process.env.BASE ?? 'http://localhost:4329') + '/' + (path === '.' ? '' : path));
await page.waitForSelector('#scene[data-drawn]', { state: 'attached' });
await page.waitForTimeout(1200);
const cdp = await page.context().newCDPSession(page);
const frames = [];
cdp.on('Page.screencastFrame', (f) => {
  frames.push([f.metadata.timestamp, f.data]);
  cdp.send('Page.screencastFrameAck', { sessionId: f.sessionId }).catch(() => {});
});
await cdp.send('Page.startScreencast', { format: 'png', everyNthFrame: 1 });
const t0 = Date.now() / 1000;
await page.locator(selector).first().click();
await page.waitForTimeout(900);
await cdp.send('Page.stopScreencast');
await browser.close();
const want = [0, 60, 120, 180, 240, 320, 400, 500, 700];
let n = 0;
for (const ms of want) {
  const f = frames.reduce((a, b) => (Math.abs(b[0] - t0 - ms / 1000) < Math.abs(a[0] - t0 - ms / 1000) ? b : a));
  await writeFile(`${out}/${String(n++).padStart(2, '0')}.png`, Buffer.from(f[1], 'base64'));
}
console.log(`${frames.length} frames in 0.9s`);
