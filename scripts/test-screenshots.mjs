// Tests for scripts/check-screenshots.mjs. Run: npm run test:screenshots
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ageStatus, checkScreenshots, daysBetween, referencedScreenshots, validateManifest } from './check-screenshots.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const manifest = JSON.parse(readFileSync(join(ROOT, 'scripts/screenshots.json'), 'utf8'));
let passed = 0;
function test(name, run) {
  run();
  passed += 1;
  console.log(`ok - ${name}`);
}

test('days are counted between calendar dates', () => {
  assert.equal(daysBetween('2026-12-09', '2026-12-09'), 0);
  assert.equal(daysBetween('2026-06-11', '2026-12-09'), 181);
});

test('a picture is fresh up to its limit and stale the day after', () => {
  const entry = { capturedOn: '2026-12-09', maxAgeDays: 90 };
  assert.equal(ageStatus(entry, '2027-03-09').status, 'fresh');
  assert.equal(ageStatus(entry, '2027-03-10').status, 'stale');
});

test('the June 2026 readings that prompted this check would have failed in December', () => {
  const entry = { capturedOn: '2026-06-11', maxAgeDays: 90 };
  assert.equal(ageStatus(entry, '2026-12-09').status, 'stale');
});

test('a written exception holds until its date and not a day longer', () => {
  const entry = { capturedOn: '2025-11-24', maxAgeDays: 365, exception: { until: '2027-03-31', why: 'needs a real iPhone' } };
  assert.equal(ageStatus(entry, '2027-03-31').status, 'excepted');
  assert.equal(ageStatus(entry, '2027-04-01').status, 'stale');
});

test('pictures are found in src, JSON-LD and meta tags, other folders are ignored', () => {
  const html = `<img src="/images/app/a.webp"><meta content="https://deepvalues.ai/images/buffett-indicator/og.jpg">
    "thumbnailUrl": "https://deepvalues.ai/images/app/poster.webp" <img src="/images/aws-con.webp">`;
  assert.deepEqual(
    [...referencedScreenshots(html, ['public/images/app', 'public/images/buffett-indicator'])].sort(),
    ['/images/app/a.webp', '/images/app/poster.webp', '/images/buffett-indicator/og.jpg'],
  );
});

test('an entry without a capture date or a limit is rejected', () => {
  const problems = validateManifest({ screenshots: [{ file: 'public/images/app/a.webp', usedOn: ['/'], shows: 'x', sha256: 'y' }] });
  assert.ok(problems.some((problem) => problem.includes('capturedOn')));
  assert.ok(problems.some((problem) => problem.includes('maxAgeDays')));
});

test('a changed picture with an unchanged entry is an error', () => {
  const copy = structuredClone(manifest);
  copy.screenshots[0].sha256 = '0'.repeat(64);
  const { errors } = checkScreenshots({ manifest: copy, todayIso: copy.screenshots[0].capturedOn });
  assert.ok(errors.some((error) => error.includes(copy.screenshots[0].file) && error.includes('changed')));
});

test('a picture used by a page but missing from the list is an error', () => {
  const copy = structuredClone(manifest);
  const dropped = copy.screenshots.shift();
  const { errors } = checkScreenshots({ manifest: copy, todayIso: dropped.capturedOn });
  assert.ok(errors.some((error) => error.includes(dropped.file) && error.includes('not in scripts/screenshots.json')));
});

test('the committed list matches the committed pictures and pages', () => {
  const newest = manifest.screenshots.map((entry) => entry.capturedOn).sort().at(-1);
  const { errors } = checkScreenshots({ manifest, todayIso: newest });
  assert.deepEqual(errors, []);
});

console.log(`${passed} tests passed`);
