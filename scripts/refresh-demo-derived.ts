/**
 * Refresh the code-computed fields of data/demo.json (match `score` and `giveBack`)
 * without calling Claude: the gaps, picks, "why" lines and intros stay as they are.
 *   npm run demo:derived
 * Use after changing scoring or give-back rules. `npm run build-demo` regenerates
 * everything (needs ANTHROPIC_API_KEY) and fills these fields itself.
 */
import fs from "node:fs";
import { DEMO_PATH, getPersona } from "../lib/data";
import { POOL_SIZE } from "../lib/engine";
import { giveBackFor } from "../lib/give-back";
import { matchStrengths, shortlist } from "../lib/match";
import type { DemoBundle, Lens } from "../lib/types";

function main() {
  const demo: DemoBundle = JSON.parse(fs.readFileSync(DEMO_PATH, "utf8"));
  const me = getPersona(demo.personaId);
  for (const lens of Object.keys(demo.matches) as Lens[]) {
    const result = demo.matches[lens];
    const strength = matchStrengths(
      shortlist({ lens, goal: demo.goal, gaps: demo.gaps.gaps, personaId: demo.personaId, limit: POOL_SIZE }),
    );
    for (const m of result.matches) {
      m.score = strength.get(m.id) ?? null;
      m.giveBack = giveBackFor(me, getPersona(m.id))?.text ?? null;
      console.log(`${lens.padEnd(8)} ${m.id} ${m.name.padEnd(14)} ${m.score == null ? "  -" : `${Math.round(m.score * 100)}%`.padStart(4)}  ${m.giveBack ?? "(no give-back)"}`);
    }
    if (result.wildcard) {
      result.wildcard.score = null;
      result.wildcard.giveBack = null;
    }
  }
  fs.writeFileSync(DEMO_PATH, JSON.stringify(demo, null, 2));
  console.log(`Wrote ${DEMO_PATH}`);
}

main();
