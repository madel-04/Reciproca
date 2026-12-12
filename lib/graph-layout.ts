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

/** On screen, in pixels from "You". */
export type Box = { l: number; r: number; t: number; b: number };
export const touch = (a: Box, b: Box) => a.l < b.r && b.l < a.r && a.t < b.b && b.t < a.b;

/** A planet and the size of its label. Higher rank gets its label first. */
export type ToLabel = { id: string; x: number; y: number; r: number; w: number; h: number; rank: number };
export type Label = { side: "below" | "right" | "left" | "above"; box: Box };

/** Space between a planet and its label. */
export const LABEL_GAP = 5;

export const planetBox = (n: { x: number; y: number; r: number }): Box => ({ l: n.x - n.r, r: n.x + n.r, t: n.y - n.r, b: n.y + n.r });

/** The four places a label can go, best first: below, then on the side facing away from "You". */
function labelSpots({ x, y, r, w, h }: ToLabel): Label[] {
  const d = r + LABEL_GAP;
  const right: Label = { side: "right", box: { l: x + d, r: x + d + w, t: y - h / 2, b: y + h / 2 } };
  const left: Label = { side: "left", box: { l: x - d - w, r: x - d, t: y - h / 2, b: y + h / 2 } };
  return [
    { side: "below", box: { l: x - w / 2, r: x + w / 2, t: y + d, b: y + d + h } },
    ...(x < 0 ? [left, right] : [right, left]),
    { side: "above", box: { l: x - w / 2, r: x + w / 2, t: y - d - h, b: y - d } },
  ];
}

/**
 * Where each label goes so that none touches another label, a planet or the edge of the
 * panel. A label with no free spot is left out, except those in `focus`: they always show,
 * in place of whatever they cover. Focus doesn't move any other label, so pointing at
 * people doesn't make the names jump around.
 */
export function placeLabels(nodes: ToLabel[], panel: Box, focus: string[] = []): Map<string, Label> {
  const placed = new Map<string, Label>();
  const fits = (n: ToLabel, { box }: Label) =>
    box.l >= panel.l && box.r <= panel.r && box.t >= panel.t && box.b <= panel.b &&
    !nodes.some((o) => o !== n && touch(box, planetBox(o)));

  for (const n of [...nodes].sort((a, b) => b.rank - a.rank)) {
    const spot = labelSpots(n).find((s) => fits(n, s) && ![...placed.values()].some((p) => touch(s.box, p.box)));
    if (spot) placed.set(n.id, spot);
  }
  for (const n of nodes) {
    if (!focus.includes(n.id) || placed.has(n.id)) continue;
    const spots = labelSpots(n);
    const spot = spots.find((s) => fits(n, s)) ?? spots[0];
    for (const [id, p] of placed) if (!focus.includes(id) && touch(spot.box, p.box)) placed.delete(id);
    placed.set(n.id, spot);
  }
  return placed;
}
