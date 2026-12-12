// Which matches the Universe screen shows: 3 per active lens, in lens order, skipping
// anyone already shown under an earlier lens. Shared by the UI and scripts/build-demo.ts.
// Also which of them are the strongest, for the graph and the list.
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

/** How many of the people on screen are called a top match, at most. */
export const TOP_MATCHES = 3;
/** Below this strength nobody is a top match, even if that leaves fewer than 3, or none. */
export const TOP_MIN_SCORE = 0.5;

/**
 * Strongest first: by match %, then by the warmer path to reach them. Anyone still tied keeps
 * the order they came in, and people without a score go last.
 */
export function byStrength(matches: Match[]): Match[] {
  // Compared as the whole % on screen, so two people who both read "82%" count as a tie.
  const pct = (m: Match) => (m.score == null || Number.isNaN(m.score) ? -1 : Math.round(m.score * 100));
  return [...matches].sort((a, b) => pct(b) - pct(a) || (b.warmPath?.score ?? 0) - (a.warmPath?.score ?? 0));
}

/**
 * The ids of the people to contact first. The graph and the list both highlight exactly these.
 * Wildcards are left out: their score is Nova's own fit, which can't be compared with ours.
 */
export function topMatchIds(matches: Match[]): Set<string> {
  const good = matches.filter((m) => m.lens !== "wildcard" && (m.score ?? 0) >= TOP_MIN_SCORE);
  return new Set(byStrength(good).slice(0, TOP_MATCHES).map((m) => m.id));
}
