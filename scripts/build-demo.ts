/**
 * Regenerate a Demo-mode bundle (data/demo/<personaId>.json) by running the real pipeline.
 *   npm run build-demo                        # R001 (default): gaps + matches + intros (~2 min)
 *   npm run build-demo -- R076                # another persona from lib/examples.ts
 *   npm run build-demo -- R076 --intros-only  # keep gaps/matches from the bundle, redo intros
 *   npm run build-demo -- R076 --missing-only # keep everything saved, add only the lenses and intros it lacks
 * Requires ANTHROPIC_API_KEY. Results vary between runs: read the bundle before committing it.
 * The wildcards stay the mock profiles (team decision): Nova is never called here.
 */
import fs from "node:fs";
import { companyProblems } from "../lib/company-check";
import { DEMO_DIR, demoPath, getPersona } from "../lib/data";
import { getGaps, getIntro, getMatches } from "../lib/engine";
import { DEMO_PERSONA, exampleFor } from "../lib/examples";
import { isSiteLang } from "../lib/site-language";
import type { DemoBundle, Lens } from "../lib/types";
import { visibleMatches } from "../lib/visible-matches";
import { wildcardsOf } from "../lib/wildcards";

async function main() {
  process.env.NOVA_MCP_URL = ""; // demo bundles keep the mock wildcards, never live Nova people

  const args = process.argv.slice(2);
  const id = args.find((a) => !a.startsWith("--")) ?? DEMO_PERSONA;
  const example = exampleFor(id);
  const file = demoPath(id);
  if (!example || !file) throw new Error(`${id}: add this persona to lib/examples.ts first`);
  const { personaId, goal, have } = example;
  const lenses: Lens[] = ["other", "been", "unusual", "comp"];
  let gaps: DemoBundle["gaps"];
  let matches: DemoBundle["matches"];

  const missingOnly = args.includes("--missing-only");
  const intros: DemoBundle["intros"] = {};

  if (missingOnly || args.includes("--intros-only")) {
    const prev: DemoBundle = JSON.parse(fs.readFileSync(file, "utf8"));
    ({ gaps, matches } = prev);
    if (missingOnly) {
      Object.assign(intros, prev.intros);
      const missing = lenses.filter((l) => !matches[l]);
      console.log(`missing lenses: ${missing.join(", ") || "none"}`);
      const results = await Promise.all(missing.map((lens) => getMatches({ goal, gaps: gaps.gaps, lens, personaId })));
      matches = { ...matches, ...Object.fromEntries(missing.map((l, i) => [l, results[i]])) };
    }
    console.log(`reusing gaps and matches from ${file}`);
  } else {
    console.log(`${personaId}: gaps…`);
    gaps = await getGaps({ goal, have, personaId });
    console.log("matches…");
    const results = await Promise.all(lenses.map((lens) => getMatches({ goal, gaps: gaps.gaps, lens, personaId })));
    matches = Object.fromEntries(lenses.map((l, i) => [l, results[i]])) as DemoBundle["matches"];
  }
  const wildcards = wildcardsOf(matches.other);

  console.log("intros…");
  // Intros only for the people the Universe screen shows with all lenses on (plus the wildcards).
  const all = [...visibleMatches(lenses, matches), ...wildcards];
  await Promise.all(
    all.filter((m) => !intros[m.id]).map(async (m) => {
      const via = m.warmPath && m.warmPath.hops.length === 3 ? m.warmPath.hops[1].id : null;
      const message = await getIntro({ personaId, matchId: m.id, via });
      const shorter = await getIntro({ personaId, matchId: m.id, via, shorter: true, previous: message });
      intros[m.id] = { message, shorter };
      console.log(`  ${m.id} ✓`);
    }),
  );

  // getIntro without a lang writes in the persona's survey language: the page uses the saved drafts only in that one.
  const surveyLang = getPersona(personaId)?.idioma_respuesta;
  const introLang = isSiteLang(surveyLang) ? surveyLang : "en";
  const bundle: DemoBundle = { personaId, goal, have, gaps, matches, introLang, intros };
  fs.mkdirSync(DEMO_DIR, { recursive: true });
  fs.writeFileSync(file, JSON.stringify(bundle, null, 2));
  console.log(`Wrote ${file}`);
  // The tests refuse a bundle with any of these: build it again, or fix the text by hand.
  for (const problem of companyProblems(bundle)) console.warn(`! ${problem}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
