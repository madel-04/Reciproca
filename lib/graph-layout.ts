// Geometry for the Universe graph. Pure functions, shared by the graph and its tests.
//
// "You" sits at the centre and your contacts on a fixed inner ring. A match's distance
// from you is linear in its match strength: 100% sits on the closest ring, 0% on the
// farthest, so the length of the line from you reads as the % of the match.

/** Your direct contacts. */
export const CONTACT_RADIUS = 110;
/** Where a 100% match sits. */
export const MATCH_RADIUS_MIN = 170;
/** Where a 0% match sits. */
export const MATCH_RADIUS_MAX = 400;
/**
 * Profiles with no score (the mock wildcards) sit on the outer edge of the galaxy, at the
 * 0% ring, and are labelled "Wildcard" rather than given a %. Live Nova people have
 * Nova's fit as their score, so they sit on the rings like everyone else.
 */
export const UNSCORED_RADIUS = MATCH_RADIUS_MAX;
/** Guide rings drawn behind the graph so distances can be read as percentages. */
export const GUIDE_PERCENTS = [100, 75, 50, 25] as const;

/** Distance from "You" for a match strength in [0, 1] (values outside are clamped). */
export function matchRadius(score: number | null | undefined): number {
  if (score == null || Number.isNaN(score)) return UNSCORED_RADIUS;
  const s = Math.min(1, Math.max(0, score));
  return MATCH_RADIUS_MIN + (1 - s) * (MATCH_RADIUS_MAX - MATCH_RADIUS_MIN);
}

/** "82%" for display; null when there is no score. */
export function matchPercent(score: number | null | undefined): string | null {
  if (score == null || Number.isNaN(score)) return null;
  return `${Math.round(Math.min(1, Math.max(0, score)) * 100)}%`;
}

/** Point at `radius` on the i-th of n evenly spaced angles (starting at the top). */
export function polar(i: number, n: number, radius: number, offset = -Math.PI / 2) {
  const a = offset + (2 * Math.PI * i) / Math.max(n, 1);
  return { fx: Math.cos(a) * radius, fy: Math.sin(a) * radius };
}
