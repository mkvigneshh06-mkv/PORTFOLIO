// Draws public/og.png from the real scene, and the icon files from public/favicon.svg.
// Needs the preview server running: npx astro build && npx astro preview --port 4329
import { readFile, writeFile } from 'node:fs/promises';
import { chromium } from '@playwright/test';

const browser = await chromium.launch({ channel: 'chrome' });
const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
await page.goto(process.env.BASE ?? 'http://localhost:4329');
await page.waitForSelector('#scene[data-drawn]', { state: 'attached' });
await page.evaluate(() => {
  document.documentElement.style.scrollbarWidth = 'none';
  document.querySelector('#tune').value = '92.5';
  document.querySelector('#tune').dispatchEvent(new Event('input', { bubbles: true }));
  for (const e of document.querySelectorAll('.top, .stage, .skip')) e.remove();
  document.body.insertAdjacentHTML('beforeend', `<div style="position:fixed;left:72px;top:64px;z-index:9;padding:26px 32px 28px;border-radius:5px;background:#17051cf2;color:#fff3ea">
    <p style="font:400 62px/1.1 'Krona One';letter-spacing:-.03em">M K Vignesh</p>
    <p style="font:600 31px/1.3 Figtree;margin-top:12px;color:#ffe8c6">AI and data science student</p></div>`);
});
await page.waitForTimeout(1500);
await page.screenshot({ path: 'public/og.png' });

const svg = await readFile('public/favicon.svg', 'utf8');
const icon = async (size, back = 'transparent', pad = 0) => {
  await page.setViewportSize({ width: size, height: size });
  await page.setContent(`<style>*{margin:0}body{background:${back};display:grid;place-items:center;height:100vh}svg{display:block;width:${size - pad * 2}px;height:${size - pad * 2}px}</style>${svg}`);
  return page.screenshot({ omitBackground: back === 'transparent' });
};
await writeFile('public/apple-touch-icon.png', await icon(180, '#2b0a2c', 22));
const sizes = [16, 32, 48];
const images = [];
for (const s of sizes) images.push(await icon(s));
const head = Buffer.alloc(6 + 16 * sizes.length);
head.writeUInt16LE(1, 2);
head.writeUInt16LE(sizes.length, 4);
let offset = head.length;
sizes.forEach((s, i) => {
  const at = 6 + 16 * i;
  head[at] = head[at + 1] = s;
  head.writeUInt16LE(1, at + 4);
  head.writeUInt16LE(32, at + 6);
  head.writeUInt32LE(images[i].length, at + 8);
  head.writeUInt32LE(offset, at + 12);
  offset += images[i].length;
});
await writeFile('public/favicon.ico', Buffer.concat([head, ...images]));
await browser.close();
console.log('Wrote og.png, apple-touch-icon.png and favicon.ico');
