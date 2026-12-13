/**
 * Translate the demo ahead of time into every page language (data/i18n/<lang>.json), so the
 * demo shows in Spanish, Catalan, Italian, French or Portuguese at once and without Claude.
 * The page is written in English, so English only needs the saved drafts (they are in Spanish).
 *   npm run translate-demo            # translate what is new since the last run
 *   npm run translate-demo -- --all   # translate everything again
 *   npm run translate-demo -- --dry   # only count what would be translated
 * Requires ANTHROPIC_API_KEY. Run it after build-demo, and read the files before committing them.
 */
import fs from "node:fs";
import { DEMO_PERSONAS } from "../lib/examples";
import { bundleTexts, draftTexts, exampleTexts, uniqueTexts } from "../lib/demo-texts";
import { demoPath } from "../lib/data";
import { SITE_LANGS, type SiteLang } from "../lib/site-language";
import { askTranslations, i18nDir, savedPath } from "../lib/translate";
import type { DemoBundle } from "../lib/types";

const BATCH = 40;

function textsFor(lang: SiteLang): string[] {
  const bundles = DEMO_PERSONAS.map((id) => JSON.parse(fs.readFileSync(demoPath(id)!, "utf8")) as DemoBundle);
  if (lang === "en") return uniqueTexts(bundles.filter((b) => b.introLang !== "en").flatMap(draftTexts));
  return uniqueTexts([...exampleTexts(), ...bundles.flatMap((b) => bundleTexts(b, { intros: b.introLang !== lang }))]);
}

async function main() {
  const args = process.argv.slice(2);
  const all = args.includes("--all");
  const dry = args.includes("--dry");
  fs.mkdirSync(i18nDir(), { recursive: true });

  for (const lang of SITE_LANGS) {
    const file = savedPath(lang);
    const before: Record<string, string> = !all && fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, "utf8")) : {};
    const texts = textsFor(lang);
    const todo = texts.filter((t) => before[t] === undefined);
    console.log(`${lang}: ${texts.length} texts, ${todo.length} to translate`);
    if (dry) continue;

    const done: Record<string, string> = { ...before };
    // Only what the demo still shows, in the order it shows it, so the file diffs well.
    // Written after every batch, so a failed run keeps what it had done.
    const save = () => {
      const table = Object.fromEntries(texts.filter((t) => done[t] !== undefined).map((t) => [t, done[t]]));
      fs.writeFileSync(file, `${JSON.stringify(table, null, 2)}\n`);
    };
    for (let i = 0; i < todo.length; i += BATCH) {
      const batch = todo.slice(i, i + BATCH);
      const out = await askTranslations(batch, lang);
      batch.forEach((t, j) => (done[t] = out[j]));
      save();
      console.log(`  ${Math.min(i + BATCH, todo.length)}/${todo.length}`);
    }
    save();
    console.log(`  wrote ${file}`);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
