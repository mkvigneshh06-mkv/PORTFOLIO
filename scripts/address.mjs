/** The site's public address, for the sitemap and share links. SITE_URL wins; Vercel supplies its own. */
export function siteAddress(env) {
  if (env.SITE_URL) return env.SITE_URL;
  if (env.VERCEL_PROJECT_PRODUCTION_URL) return `https://${env.VERCEL_PROJECT_PRODUCTION_URL}`;
  if (env.VERCEL) throw new Error('This build does not know its address. Add SITE_URL in the Vercel project settings.');
  return 'http://localhost:4321';
}
