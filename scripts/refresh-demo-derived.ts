/**
 * Refresh the code-computed fields of the demo bundles in data/demo/ (match `score`, `giveBack`, the
 * labels of the paths and doors, your contacts, and the mock wildcards) without calling Claude: the gaps, picks, "why" lines and intros stay as they are.
 *   npm run demo:derived            # every bundle
 *   npm run demo:derived -- R076    # one persona
 * Use after changing scoring, give-back rules or hop labels. `npm run build-demo` regenerates
 * everything (needs ANTHROPIC_API_KEY) and fills these fields itself.
 */
import fs from "node:fs";
import { DEMO_DIR, demoPath, getPersona, getProfile } from "../lib/data";
import { POOL_SIZE } from "../lib/engine";
import { giveBackFor } from "../lib/give-back";
import { contactsOf, doorsToCompanies, warmPath } from "../lib/graph";
import { matchStrengths, shortlist } from "../lib/match";
import { findWildcards } from "../lib/nova";
import type { DemoBundle, Lens } from "../lib/types";

async function main() {
  process.env.NOVA_MCP_URL = ""; // demo bundles keep the mock wildcards, never live Nova people
  const only = process.argv.slice(2).find((a) => !a.startsWith("--"));
  const ids = only ? [only] : fs.readdirSync(DEMO_DIR).filter((f) => f.endsWith(".json")).map((f) => f.slice(0, -5));
  for (const id of ids) {
    const file = demoPath(id);
    if (!file || !fs.existsSync(file)) throw new Error(`No demo bundle for ${id}`);
    await refresh(file);
  }
}

async function refresh(file: string) {
  const demo: DemoBundle = JSON.parse(fs.readFileSync(file, "utf8"));
  console.log(`— ${demo.personaId}`);
  const me = getPersona(demo.personaId);
  const targets = getProfile(demo.personaId)?.target_companies.map((c) => c.id) ?? [];
  for (const lens of Object.keys(demo.matches) as Lens[]) {
    const result = demo.matches[lens];
    if (!result) continue;
    const strength = matchStrengths(
      shortlist({ lens, goal: demo.goal, gaps: demo.gaps.gaps, personaId: demo.personaId, limit: POOL_SIZE }),
    );
    for (const m of result.matches) {
      m.score = strength.get(m.id) ?? null;
      m.giveBack = giveBackFor(me, getPersona(m.id))?.text ?? null;
      m.warmPath = warmPath(demo.personaId, m.id);
      console.log(`${lens.padEnd(8)} ${m.id} ${m.name.padEnd(14)} ${m.score == null ? "  -" : `${Math.round(m.score * 100)}%`.padStart(4)}  ${m.giveBack ?? "(no give-back)"}`);
    }
    result.contacts = contactsOf(demo.personaId);
    result.doors = doorsToCompanies(demo.personaId, targets).slice(0, 5);
    // The mock wildcards are deterministic (no Claude call), so they are recomputed too.
    result.wildcards = await findWildcards({ goal: demo.goal, gaps: demo.gaps.gaps, personaId: demo.personaId });
    result.wildcard = result.wildcards[0] ?? null;
    console.log(`${lens.padEnd(8)} wildcards: ${result.wildcards.map((w) => `${w.id} ${w.name}`).join(", ")}`);
  }
  fs.writeFileSync(file, JSON.stringify(demo, null, 2));
  console.log(`Wrote ${file}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
