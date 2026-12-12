import type { MatchesResponse } from "./types";

/** The wildcards in a lens result, also for older results that only have `wildcard`. */
export function wildcardsOf(r: MatchesResponse | undefined) {
  if (!r) return [];
  return r.wildcards ?? (r.wildcard ? [r.wildcard] : []);
}
