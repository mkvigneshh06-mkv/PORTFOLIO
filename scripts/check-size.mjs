// Fails the build if any page can load more than 150 KB of compressed JavaScript,
// counting everything it might fetch later as well as at the start.
import { readFile, readdir } from 'node:fs/promises';
import { dirname, join, posix } from 'node:path';
import { gzipSync } from 'node:zlib';

const LIMIT = +(process.env.JS_LIMIT_KB ?? 150) * 1024;
const pages = (await readdir('dist', { recursive: true })).filter((f) => f.endsWith('.html'));
let failed = false;
for (const page of pages) {
  const html = await readFile(join('dist', page), 'utf8');
  const seen = new Map();
  const visit = async (url) => {
    if (seen.has(url)) return;
    const code = await readFile(join('dist', url));
    seen.set(url, gzipSync(code, { level: 9 }).length);
    for (const [, ref] of code.toString().matchAll(/["'`]((?:\.{1,2}\/|\/?_astro\/)[^"'`]+\.js)["'`]/g))
      await visit(ref.startsWith('.') ? posix.join(dirname(url).replaceAll('\\', '/'), ref) : `/${ref.replace(/^\//, '')}`);
  };
  for (const [, src] of html.matchAll(/<script[^>]+src="([^"]+)"/g)) await visit(src);
  const inline = [...html.matchAll(/<script(?![^>]*src=)[^>]*>([\s\S]*?)<\/script>/g)].map((m) => m[1]).join('\n');
  for (const [, ref] of inline.matchAll(/["'`](\/_astro\/[^"'`]+\.js)["'`]/g)) await visit(ref);
  const total = [...seen.values()].reduce((a, b) => a + b, 0) + (inline ? gzipSync(inline).length : 0);
  const over = total > LIMIT;
  failed ||= over;
  console.log(`${over ? 'TOO BIG' : 'ok'}  ${(total / 1024).toFixed(1).padStart(6)} KB  ${seen.size} scripts  ${page.replaceAll('\\', '/')}`);
}
if (failed) {
  console.error(`JavaScript limit is ${LIMIT / 1024} KB compressed per page.`);
  process.exit(1);
}
if (!process.env.SITE_URL && !process.env.VERCEL_PROJECT_PRODUCTION_URL) console.warn('Note: SITE_URL is not set, so the sitemap and share links point to localhost. Set it before you upload (see README.md).');
