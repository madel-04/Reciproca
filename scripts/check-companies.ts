/**
 * Run live searches and check that every company in the answers is one the user wrote, or says
 * where it comes from (lib/company-check.ts). Exits with an error when one doesn't.
 *   npm run check-companies             # the 5 searches below: 3 personas, 2 without one
 *   npm run check-companies -- --print  # also print the gaps, to read them
 * Requires ANTHROPIC_API_KEY. Run it after changing the gaps or matches prompts: a pass is a
 * sample, not a proof, because the answers vary between runs.
 */
import { companyProblems } from "../lib/company-check";
import { getGaps, getMatches } from "../lib/engine";
import { DEMO_EXAMPLE, EXAMPLES, exampleFor } from "../lib/examples";
import type { DemoBundle, Lens } from "../lib/types";

const LENSES: Lens[] = ["other", "been", "unusual", "comp"];

type Search = { name: string; personaId: string | null; goal: string; have: string };
const SEARCHES: Search[] = [
  { name: "Marisol, as in the demo", ...DEMO_EXAMPLE },
  // His survey has two companies and here he names only one, so both rules apply at once.
  { name: "Sergio, naming one of his two companies", ...exampleFor("R076")!, goal: "Break into TV fiction as a production coordinator, ideally at Brújula Media." },
  { name: "Rebeca", ...EXAMPLES[0] },
  {
    name: "Nobody selected, naming no company",
    personaId: null,
    goal: "Move from hotel reception into revenue management at a big hotel chain in Madrid.",
    have: "Six years at the front desk of a four-star hotel, good Excel, fluent English and French.",
  },
  {
    name: "Nobody selected, naming one",
    personaId: null,
    goal: "Get a first job as a data analyst, ideally at Banco Alcor or another bank in Barcelona.",
    have: "A maths degree, a Python and SQL bootcamp, and two years teaching in a secondary school.",
  },
];

async function main() {
  process.env.NOVA_MCP_URL = ""; // the wildcards are real people found by Nova, not Claude's text
  const print = process.argv.includes("--print");
  let failed = 0;
  for (const { name, personaId, goal, have } of SEARCHES) {
    const gaps = await getGaps({ goal, have, personaId });
    const results = await Promise.all(LENSES.map((lens) => getMatches({ goal, have, gaps: gaps.gaps, lens, personaId })));
    const matches: DemoBundle["matches"] = Object.fromEntries(LENSES.map((l, i) => [l, results[i]]));
    const problems = companyProblems({ goal, have, personaId, gaps, matches });
    console.log(`${problems.length ? "✗" : "✓"} ${name}`);
    for (const p of problems) console.log(`    ${p}`);
    if (print) {
      for (const g of gaps.gaps) console.log(`    [${g.type}] ${g.title}: ${g.why}`);
      console.log(`    ${gaps.overlooked}`);
    }
    failed += problems.length;
  }
  if (failed) process.exitCode = 1;
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
