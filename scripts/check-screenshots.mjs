// Product screenshots carry numbers (a gauge reading, a price, a filing quarter) that go stale without
// anyone noticing: in December 2026 the Buffett Indicator page still showed readings captured in June.
// scripts/screenshots.json lists every such picture with the date it was captured. This check fails when
//   - a page uses a picture from a screenshot folder that the list does not know,
//   - a listed file is missing, or its bytes changed without the list being updated (sha256),
//   - a picture is older than its maxAgeDays (unless an entry carries a dated, written exception).
//
//   node scripts/check-screenshots.mjs              strict: any problem exits 1 (daily cron guard)
//   node scripts/check-screenshots.mjs --age=warn   age problems only print a warning (npm run build)
//   node scripts/check-screenshots.mjs --today=2027-03-01   pretend it is another day
//
// How to recapture: doc/screenshots.md.
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const DAY_MS = 24 * 60 * 60 * 1000;
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

export function daysBetween(fromIso, toIso) {
  return Math.floor((Date.parse(`${toIso}T00:00:00Z`) - Date.parse(`${fromIso}T00:00:00Z`)) / DAY_MS);
}

/** Age verdict for one entry: 'fresh', 'excepted' (too old, but a written exception still holds) or 'stale'. */
export function ageStatus(entry, todayIso) {
  const age = daysBetween(entry.capturedOn, todayIso);
  if (age <= entry.maxAgeDays) return { status: 'fresh', age };
  const until = entry.exception?.until;
  if (until && daysBetween(todayIso, until) >= 0) return { status: 'excepted', age };
  return { status: 'stale', age };
}

/** Problems with the shape of the list itself. */
export function validateManifest(manifest) {
  const problems = [];
  const seen = new Set();
  for (const entry of manifest.screenshots ?? []) {
    const name = entry.file ?? '(no file)';
    if (seen.has(name)) problems.push(`${name}: listed twice`);
    seen.add(name);
    for (const field of ['file', 'shows', 'capturedOn', 'sha256']) {
      if (typeof entry[field] !== 'string' || !entry[field]) problems.push(`${name}: "${field}" is missing`);
    }
    if (!Array.isArray(entry.usedOn) || entry.usedOn.length === 0) problems.push(`${name}: "usedOn" is missing`);
    if (!ISO_DATE.test(entry.capturedOn ?? '')) problems.push(`${name}: "capturedOn" must be YYYY-MM-DD`);
    if (!Number.isInteger(entry.maxAgeDays) || entry.maxAgeDays <= 0) problems.push(`${name}: "maxAgeDays" must be a positive whole number`);
    if (entry.exception && (!ISO_DATE.test(entry.exception.until ?? '') || !entry.exception.why)) {
      problems.push(`${name}: an exception needs "until" (YYYY-MM-DD) and "why"`);
    }
  }
  return problems;
}

/** Site paths (/images/...) of screenshot-folder pictures that the pages use. */
export function referencedScreenshots(html, folders) {
  const found = new Set();
  const pattern = /\/images\/[A-Za-z0-9_./-]+\.(?:webp|png|jpe?g|avif|gif)/g;
  for (const match of html.match(pattern) ?? []) {
    if (folders.some((folder) => match.startsWith(`/${folder.replace(/^public\//, '')}/`))) found.add(match);
  }
  return found;
}

function pageFiles() {
  const pages = readdirSync(ROOT).filter((name) => name.endsWith('.html')).map((name) => join(ROOT, name));
  for (const dir of ['buffett-indicator', 'privacy']) {
    const walk = (folder) => {
      if (!existsSync(folder)) return;
      for (const item of readdirSync(folder, { withFileTypes: true })) {
        if (item.isDirectory()) walk(join(folder, item.name));
        else if (item.name.endsWith('.html')) pages.push(join(folder, item.name));
      }
    };
    walk(join(ROOT, dir));
  }
  return pages;
}

export function checkScreenshots({ manifest, todayIso, root = ROOT, pages = pageFiles() }) {
  const errors = validateManifest(manifest);
  const stale = [];
  const excepted = [];
  const listed = new Set(manifest.screenshots.map((entry) => entry.file));
  const ignored = new Set(manifest.notScreenshots ?? []);

  for (const page of pages) {
    for (const sitePath of referencedScreenshots(readFileSync(page, 'utf8'), manifest.folders)) {
      const file = `public${sitePath}`;
      if (!listed.has(file) && !ignored.has(file)) {
        errors.push(`${file}: used by ${page.slice(root.length + 1)} but not in scripts/screenshots.json`);
      }
    }
  }

  for (const entry of manifest.screenshots) {
    const path = join(root, entry.file);
    if (!existsSync(path)) {
      errors.push(`${entry.file}: file is missing`);
      continue;
    }
    const sha256 = createHash('sha256').update(readFileSync(path)).digest('hex');
    if (sha256 !== entry.sha256) {
      errors.push(`${entry.file}: the picture changed but its entry did not (update capturedOn, shows and sha256 to ${sha256})`);
    }
    if (!ISO_DATE.test(entry.capturedOn ?? '')) continue;
    const { status, age } = ageStatus(entry, todayIso);
    const line = `${entry.file}: captured ${entry.capturedOn}, ${age} days ago (limit ${entry.maxAgeDays}); shows ${entry.shows}`;
    if (status === 'stale') stale.push(line);
    if (status === 'excepted') excepted.push(`${line}; exception until ${entry.exception.until}: ${entry.exception.why}`);
  }
  return { errors, stale, excepted };
}

function main() {
  const args = process.argv.slice(2);
  const ageMode = args.includes('--age=warn') ? 'warn' : 'fail';
  const todayArg = args.find((arg) => arg.startsWith('--today='));
  const todayIso = todayArg ? todayArg.slice('--today='.length) : new Date().toISOString().slice(0, 10);
  const manifest = JSON.parse(readFileSync(join(ROOT, 'scripts/screenshots.json'), 'utf8'));
  const { errors, stale, excepted } = checkScreenshots({ manifest, todayIso });

  for (const line of excepted) console.log(`KNOWN  ${line}`);
  for (const line of stale) console.log(`${ageMode === 'warn' ? 'WARN ' : 'STALE'}  ${line}`);
  for (const line of errors) console.log(`ERROR  ${line}`);

  const failed = errors.length > 0 || (ageMode === 'fail' && stale.length > 0);
  const total = manifest.screenshots.length;
  console.log(
    `screenshots ${failed ? 'FAILED' : 'OK'}: ${total} listed, ${stale.length} too old, ${excepted.length} with a dated exception, ${errors.length} errors (${todayIso}). Recapture: doc/screenshots.md`,
  );
  process.exit(failed ? 1 : 0);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) main();
