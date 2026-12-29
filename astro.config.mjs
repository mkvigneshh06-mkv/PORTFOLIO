import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import { siteAddress } from './scripts/address.mjs';

// Set SITE_URL when you build for a real address. See README.md.
const site = siteAddress(process.env);

export default defineConfig({
  site,
  output: 'static',
  integrations: [sitemap()],
  devToolbar: { enabled: false },
  build: { inlineStylesheets: 'auto' },
});
