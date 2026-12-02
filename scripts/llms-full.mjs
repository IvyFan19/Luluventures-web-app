// Builds /llms-full.txt: public/llms.txt followed by the key pages' English text as plain markdown, taken from
// public/locales/en.json, so the file says what the pages say and moves with them. Emitted by the build
// (vite.config.ts, plugin `llms-full`); nothing to run by hand.
import { readFileSync } from 'fs';
import { join } from 'path';

// Inline HTML in a few strings (links, spans) becomes markdown or plain text.
const text = (s) =>
  String(s ?? '')
    .replace(/<a [^>]*href="([^"]+)"[^>]*>([^<]*)<\/a>/g, '[$2]($1)')
    .replace(/<br\s*\/?>/g, ' ')
    .replace(/<[^>]+>/g, '')
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
    .trim();

export function buildLlmsFull(root) {
  const llms = readFileSync(join(root, 'public', 'llms.txt'), 'utf8').trimEnd();
  const t = JSON.parse(readFileSync(join(root, 'public', 'locales', 'en.json'), 'utf8'));
  const k = (key) => text(t[key]);
  const faq = (prefix, n, answerKey = (i) => `${prefix}a${i}`) =>
    Array.from({ length: n }, (_, i) => i + 1)
      .filter((i) => t[`${prefix}q${i}`])
      .map((i) => `### ${k(`${prefix}q${i}`)}\n\n${k(answerKey(i)) || k(`${prefix}a${i}Html`)}`)
      .join('\n\n');

  const home = `# Page: DeepValues home (https://deepvalues.ai/)

${k('hero.headlineHtml')} ${k('hero.subheadline')}

${k('hero.subtitle')}

${k('hero.ctaNote')}

## ${k('features.heading')}

${k('features.subtitle')}

### ${k('features.slide2.title')}

- ${k('features.slide2.bullet1')}
- ${k('features.slide2.bullet2')}
- ${k('features.slide2.bullet3')}

### ${k('features.slide4.title')}

- ${k('features.slide4.bullet1')}
- ${k('features.slide4.bullet2')}
- ${k('features.slide4.bullet3')}

## ${k('intelligence.heading')}

${k('intelligence.subtitle')}

${[1, 2, 3, 4, 5, 6].map((i) => `- **${k(`intelligence.slide${i}.eyebrow`)}**: ${k(`intelligence.slide${i}.headlineHtml`)} ${k(`intelligence.slide${i}.desc`)}`).join('\n')}

## ${k('research.heading')}

${k('research.subtitle')} https://research.deepvalues.ai/

- ${k('research.tiles.companies')}
- ${k('research.tiles.gurus')}
- ${k('research.tiles.principles')}
- ${k('research.agents')}

## ${k('letter.name')}

${k('letter.promise')}

- ${k('letter.bullet1')}
- ${k('letter.bullet2')}
- ${k('letter.bullet3')}

${k('letter.fine')}. Subscribe: https://app.deepvalues.ai/letter

## API

${k('api.bodyHtml')}

## ${k('faq.heading')}

${faq('faq.', 8)}`;

  const bi = `# Page: Buffett Indicator app (https://deepvalues.ai/buffett-indicator/)

${k('bi.promise')}

${k('bi.names')}

${k('bi.heroNote')}

- iPhone (Buffett Indicator): https://apps.apple.com/us/app/buffett-indicator/id6747404614
- Android (Buffett Indicator & Shiller PE): https://play.google.com/store/apps/details?id=com.luluventures.bubblewatch.android
- Today's readings: https://app.deepvalues.ai/en/indicators

## ${k('bi.gauges.heading')}

${k('bi.gauges.subtitle')}

### ${k('bi.buffett.title')}: ${k('bi.buffett.formula')}

${k('bi.buffett.body')}

### ${k('bi.shiller.title')}: ${k('bi.shiller.formula')}

${k('bi.shiller.body')}

## ${k('bi.features.heading')}

${[1, 2, 3, 4, 5, 6, 7, 8].map((i) => `- **${k(`bi.f${i}.title`)}**: ${k(`bi.f${i}.body`)}`).join('\n')}

## ${k('faq.heading')}

${faq('bi.faq.', 6)}`;

  return `${llms}

---

The sections below are the English text of the key pages on deepvalues.ai, for language models that read one file.
Prices and plans: the pricing page (https://app.deepvalues.ai/en/pricing) is the source of truth.

---

${home}

---

${bi}
`;
}
