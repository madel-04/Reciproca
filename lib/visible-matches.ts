// Which matches the Universe screen shows: 3 per active lens, in lens order, skipping
// anyone already shown under an earlier lens. Shared by the UI and scripts/build-demo.ts.
import type { Lens, Match, MatchesResponse } from "./types";

export const SHOWN_PER_LENS = 3;

export function visibleMatches(lenses: Lens[], results: Partial<Record<Lens, MatchesResponse>>): Match[] {
  const seen = new Set<string>();
  const out: Match[] = [];
  for (const lens of lenses) {
    let n = 0;
    for (const m of results[lens]?.matches ?? []) {
      if (n >= SHOWN_PER_LENS) break;
      if (seen.has(m.id)) continue;
      seen.add(m.id);
      out.push(m);
      n++;
    }
  }
  return out;
}
