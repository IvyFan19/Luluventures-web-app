# Architecture Decisions — Lulu Web App

Append-only log of non-obvious decisions made about this codebase. **Never edit past entries.** When a previous decision is reversed, write a **new** entry that explains why.

## Format (copy this for every new entry)

```
## YYYY-MM-DD — <short title>

**Decision**: What was decided.

**Why**: The forcing function — the constraint, deadline, or principle that made
this the right choice now. Be specific. "Performance" is not a reason; "p95
latency on /home was 4s on a Pixel 6, target was <2s" is.

**Alternatives considered**: What you ruled out, and why.

**Reversal cost**: How hard would it be to undo this in 6 months? (low / med / high)
```

---

## 2026-11-14 — Host deepvalues.ai on Azure Static Web Apps instead of S3 + CloudFront

**Decision**: Move the landing site to an Azure Static Web App (`deepvalues-web`, Standard, resource group `deepvalues-web-rg`, westus2). Deploy with `scripts/deploy-azure-swa.sh` (preview first, then production). S3 + CloudFront stay in place until the founder retires them. Plan and cutover steps: `doc/azure-swa-migration.md`.

**Why**: Founder approval on 2026-11-14: Azure credits cover hosting, and the rest of DeepValues (Container Apps, Postgres) already runs on Azure, so one cloud and one bill. SWA gives the same global static hosting, free certificates, preview environments and edge purge on deploy, without the manual CloudFront invalidation.

**Alternatives considered**: SWA Free (no SLA, hard 100 GB bandwidth cap with no overage); Azure Storage static website + Front Door (Front Door Standard costs more than SWA Standard and needs more configuration); staying on AWS (no credits).

**Reversal cost**: low. DNS points back to CloudFront within minutes (TTL 60 s) while the distribution and bucket still exist.


<!--
First real entries land below this line.

Examples of decisions worth recording (not exhaustive):
- Picking a hosting provider (CloudFront + S3 vs Vercel vs Netlify)
- Picking an auth provider (Cognito vs Auth0 vs Supabase Auth)
- Picking a styling approach (Tailwind vs CSS Modules vs styled-components)
- Major library swaps (React Router 6 → 7, etc.)
- "We will NOT do X because Y" decisions
-->

## 2026-12-09 — Product screenshots are listed with a capture date and checked for age

**Decision**: Every picture that shows a reading, a price or a filing date is listed in
`scripts/screenshots.json` with the day it was captured and a limit (90 days for a live reading).
`scripts/check-screenshots.mjs` fails when one is past its limit, unlisted, or changed without its entry;
it runs in `npm run build` (age is a warning there) and is meant for the daily cron guard (age is a failure
there). See `doc/screenshots.md`.

**Why**: The Buffett Indicator page showed June readings (Shiller PE 42.7, Buffett Indicator 228.3) in
December, when the real ones were 37.6 and 219.7, and a tool that read the page reused the pictures in social
cards. Nothing told anyone the pictures had aged.

**Alternatives considered**: (1) Draw the gauge live on the page from `app.deepvalues.ai/api/v1/indicators/*`
instead of a picture: rejected for now, because that endpoint's Buffett Indicator is the quarterly series (255,
as of 2026-04-01 on the day of this entry) and would disagree with the daily 219.7 the apps show; the pictures
are also the store listing art, which shows the product, not only the number. (2) Neutral screens with no
number: there is no such state in the product, and inventing one would mean a made-up reading. (3) Refresh
once and move on: that is how the June pictures aged.

**Reversal cost**: low (delete the list, the script and the `build` prefix).
