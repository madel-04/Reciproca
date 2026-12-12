/**
 * Regenerate data/demo.json for Demo mode by running the real pipeline for R001.
 *   npm run build-demo                   # gaps + matches + intros (~2 min)
 *   npm run build-demo -- --intros-only  # keep gaps/matches from data/demo.json, redo intros
 * Requires ANTHROPIC_API_KEY.
 */
import fs from "node:fs";
import { DEMO_PATH } from "../lib/data";
import { getGaps, getIntro, getMatches } from "../lib/engine";
import { DEMO_EXAMPLE } from "../lib/examples";
import type { DemoBundle, Lens } from "../lib/types";
import { visibleMatches } from "../lib/visible-matches";
import { wildcardsOf } from "../lib/wildcards";

async function main() {
  const { personaId, goal, have } = DEMO_EXAMPLE;
  const lenses: Lens[] = ["other", "been", "unusual"];
  let gaps: DemoBundle["gaps"];
  let matches: DemoBundle["matches"];

  if (process.argv.includes("--intros-only")) {
    const prev: DemoBundle = JSON.parse(fs.readFileSync(DEMO_PATH, "utf8"));
    ({ gaps, matches } = prev);
    console.log("reusing gaps and matches from data/demo.json");
  } else {
    console.log("gaps…");
    gaps = await getGaps({ goal, have, personaId });
    console.log("matches…");
    const results = await Promise.all(lenses.map((lens) => getMatches({ goal, gaps: gaps.gaps, lens, personaId })));
    matches = Object.fromEntries(lenses.map((l, i) => [l, results[i]])) as DemoBundle["matches"];
  }
  const wildcards = wildcardsOf(matches.other);

  console.log("intros…");
  const intros: DemoBundle["intros"] = {};
  // Intros only for the people the Universe screen shows with all lenses on (plus the wildcards).
  const all = [...visibleMatches(lenses, matches), ...wildcards];
  await Promise.all(
    all.map(async (m) => {
      const via = m.warmPath && m.warmPath.hops.length === 3 ? m.warmPath.hops[1].id : null;
      const message = await getIntro({ personaId, matchId: m.id, via });
      const shorter = await getIntro({ personaId, matchId: m.id, via, shorter: true, previous: message });
      intros[m.id] = { message, shorter };
      console.log(`  ${m.id} ✓`);
    }),
  );

  const bundle: DemoBundle = { personaId, goal, have, gaps, matches, intros };
  fs.writeFileSync(DEMO_PATH, JSON.stringify(bundle, null, 2));
  console.log(`Wrote ${DEMO_PATH}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
