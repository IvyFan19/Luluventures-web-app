// Writes public/sitemap.xml: one <url> per prerendered landing page (scripts/site-locales.mjs), each with
// the full set of hreflang alternates, then the single-URL pages. Run after changing a page or adding a language:
//   node scripts/gen-sitemap.mjs            (lastmod = the last commit that touched each page's sources)
//   node scripts/gen-sitemap.mjs 2026-12-02 (force one lastmod on every URL)
// A source file with uncommitted changes counts as changed today. `npm run test:i18n` checks the committed
// file lists every language.
import { writeFileSync } from 'fs';
import { execFileSync } from 'child_process';
import { dirname, join } from 'path';
import { fileURLToPath } from 'url';
import { SITE_LOCALES, SITE_ORIGIN, landingUrl, landingAlternates } from './site-locales.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const forced = process.argv[2];
const today = new Date().toISOString().slice(0, 10);
const git = (args) => execFileSync('git', args, { cwd: ROOT, encoding: 'utf8' }).trim();

// The newest content date among the given source paths: today when one has uncommitted changes,
// otherwise the committer date of the last commit that touched any of them.
const lastmodOf = (paths) => {
  if (forced) return forced;
  if (git(['status', '--porcelain', '--', ...paths])) return today;
  return git(['log', '-1', '--format=%cs', '--', ...paths]) || today;
};

// Pages with one URL in every language (translated in the browser)
const PAGES = [
  { path: '/buffett-indicator/', sources: ['buffett-indicator/index.html'], changefreq: 'monthly', priority: '0.8' },
  { path: '/privacy.html', sources: ['privacy.html', 'public/locales/legal/privacy'], changefreq: 'monthly', priority: '0.6' },
  { path: '/terms.html', sources: ['terms.html', 'public/locales/legal/terms'], changefreq: 'monthly', priority: '0.5' },
  { path: '/privacy/buffett-indicator/', sources: ['privacy/buffett-indicator/index.html', 'public/locales/legal/bi-privacy'], changefreq: 'monthly', priority: '0.5' },
];

const alternates = landingAlternates()
  .map((a) => `    <xhtml:link rel="alternate" hreflang="${a.hreflang}" href="${a.href}" />`)
  .join('\n');
const landing = SITE_LOCALES.map((loc) => `  <url>
    <loc>${landingUrl(loc)}</loc>
    <lastmod>${lastmodOf(['index.html', `public/locales/${loc.code}.json`])}</lastmod>
    <changefreq>weekly</changefreq>
    <priority>${loc.code === 'en' ? '1.0' : '0.9'}</priority>
${alternates}
  </url>`);
const pages = PAGES.map((p) => `  <url>
    <loc>${SITE_ORIGIN}${p.path}</loc>
    <lastmod>${lastmodOf(p.sources)}</lastmod>
    <changefreq>${p.changefreq}</changefreq>
    <priority>${p.priority}</priority>
  </url>`);

const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${landing.concat(pages).join('\n')}
</urlset>
`;
writeFileSync(join(ROOT, 'public', 'sitemap.xml'), xml);
console.log(`sitemap.xml: ${SITE_LOCALES.length} landing pages + ${PAGES.length} pages`);
