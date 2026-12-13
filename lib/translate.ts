// Translates what the page shows that isn't fixed interface text: what Claude wrote (gaps, why
// someone matters), what code wrote in English (how you know someone, what you can offer), and
// the example personas. Fixed interface text has its own hand-written dictionary (lib/i18n).
//
// Order of lookup, per text: the committed demo translations (data/i18n/<lang>.json, made by
// `npm run translate-demo`, so the demo works without Claude), then the API cache, then Claude.
// Without an API key, a text with no saved translation stays as it is.
import fs from "node:fs";
import path from "node:path";
import { z } from "zod";
import { cached, isPrivate } from "./cache";
import { askJSON, hasApiKey } from "./claude";
import { writeIn, type SiteLang } from "./site-language";

/** Most texts in one Claude call; longer lists go in several. */
const BATCH = 60;
/** Longer than any text the page shows: a pasted document is not translated. */
export const MAX_TEXT = 4000;

export const i18nDir = () => path.join(process.cwd(), "data", "i18n");
export const savedPath = (lang: SiteLang) => path.join(i18nDir(), `${lang}.json`);

const saved = new Map<SiteLang, Record<string, string>>();
/** The committed translations for a language (read once), plus what has been translated since. */
export function savedTranslations(lang: SiteLang): Record<string, string> {
  let table = saved.get(lang);
  if (!table) {
    try {
      table = JSON.parse(fs.readFileSync(savedPath(lang), "utf8")) as Record<string, string>;
    } catch {
      table = {};
    }
    saved.set(lang, table);
  }
  return table;
}

const Out = z.object({ translations: z.array(z.string()) });

/** One Claude call: the texts, in order, in `lang`. Exported for the demo script. */
export async function askTranslations(texts: string[], lang: SiteLang): Promise<string[]> {
  const out = await askJSON(Out, {
    system: `You translate the text of a networking app into ${writeIn(lang)}.
Translate each input text into ${writeIn(lang)}, in the same order, one output per input: exactly ${texts.length} outputs.
The texts can be in any language, mostly English or Spanish. If one is already in ${writeIn(lang)}, return it unchanged.
Keep the names of people, companies, cities and places exactly as they are, and keep numbers, percentages, arrows (→) and punctuation.
Keep the tone: short, plain, friendly. Don't add or drop information. Don't use em dashes.
Address the reader informally, as the rest of the app does (tú in Spanish, tu in Catalan, Italian and French, tu in European Portuguese), never with usted, vous, Lei or você.
Refer to people by name or with the same pronouns the text uses.`,
    user: JSON.stringify({ texts }),
    maxTokens: 16000,
  });
  if (out.translations.length === texts.length) return out.translations;
  // Now and then one goes missing in a long list, and then none can be matched to its text: ask again in halves.
  if (texts.length === 1) throw new Error("Claude sent back no translation");
  const half = Math.ceil(texts.length / 2);
  return [...(await askTranslations(texts.slice(0, half), lang)), ...(await askTranslations(texts.slice(half), lang))];
}

/** The texts with no translation into `lang` yet, once each. */
export function untranslated(texts: string[], lang: SiteLang): string[] {
  const table = savedTranslations(lang);
  return [...new Set(texts.filter((t) => t.trim() && table[t] === undefined))];
}

/**
 * The texts in `lang`, in order. What the page shows is written in English already, so it never
 * asks for English (components/i18n.ts); the drafts do. Texts nobody can translate (no key, Claude
 * failed) stay as they are, or with `must` the failure is thrown.
 */
export async function translateTexts(texts: string[], lang: SiteLang, opts: { must?: boolean } = {}): Promise<string[]> {
  const table = savedTranslations(lang);
  const missing = untranslated(texts, lang);
  if (missing.length && hasApiKey()) {
    for (let i = 0; i < missing.length; i += BATCH) {
      const batch = missing.slice(i, i + BATCH);
      try {
        const { value } = await cached("translate", { lang, texts: batch }, () => askTranslations(batch, lang), {
          memoryOnly: batch.some(isPrivate),
        });
        batch.forEach((t, j) => (table[t] = value[j]));
      } catch (err) {
        if (opts.must) throw err;
        console.error(err); // shown in English rather than not at all
      }
    }
  }
  return texts.map((t) => table[t] ?? t);
}
