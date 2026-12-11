/**
 * Regenerate data/demo.json for Demo mode by running the real pipeline for R001.
 *   npm run build-demo
 * Requires ANTHROPIC_API_KEY. Takes ~1 minute.
 */
import fs from "node:fs";
import { DEMO_PATH } from "../lib/data";
import { getGaps, getIntro, getMatches } from "../lib/engine";
import { DEMO_EXAMPLE } from "../lib/examples";
import type { DemoBundle, Lens } from "../lib/types";

async function main() {
  const { personaId, goal, have } = DEMO_EXAMPLE;
  console.log("gaps…");
  const gaps = await getGaps({ goal, have, personaId });

  const lenses: Lens[] = ["other", "been", "unusual"];
  console.log("matches…");
  const results = await Promise.all(lenses.map((lens) => getMatches({ goal, gaps: gaps.gaps, lens, personaId })));
  const matches = Object.fromEntries(lenses.map((l, i) => [l, results[i]])) as DemoBundle["matches"];

  console.log("intros…");
  const intros: DemoBundle["intros"] = {};
  const all = results.flatMap((r) => [...r.matches, ...(r.wildcard ? [r.wildcard] : [])]);
  for (const m of all) {
    if (intros[m.id]) continue;
    const via = m.warmPath && m.warmPath.hops.length === 3 ? m.warmPath.hops[1].id : null;
    const message = await getIntro({ personaId, matchId: m.id, via });
    const shorter = await getIntro({ personaId, matchId: m.id, via, shorter: true, previous: message });
    intros[m.id] = { message, shorter };
    console.log(`  ${m.id} ✓`);
  }

  const bundle: DemoBundle = { personaId, goal, have, gaps, matches, intros };
  fs.writeFileSync(DEMO_PATH, JSON.stringify(bundle, null, 2));
  console.log(`Wrote ${DEMO_PATH}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
