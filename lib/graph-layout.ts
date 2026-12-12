// Geometry for the Universe graph. Pure functions, shared by the graph and its tests.
//
// "You" sits at the centre and your contacts on a fixed inner ring. A match's distance from
// you is linear in its match strength, on a scale that runs from the strongest person on
// screen to the weakest (matchScale), so they always use the whole space. The guide rings and
// zones are drawn with the same scale, so they always stand for the same %.
//
// Orbits are circles on purpose (#68). On ellipses a strong match off to the side can be
// farther away than a weaker one above, and they didn't make the graph any larger.

/** Your direct contacts. */
export const CONTACT_RADIUS = 110;
/** The closest a match gets: where the strongest one on screen sits. */
export const MATCH_RADIUS_MIN = 170;
/** The farthest a match gets: where the weakest one on screen sits. */
export const MATCH_RADIUS_MAX = 400;
/** Where the last zone has faded out. */
export const ZONES_END = 425;
/**
 * Profiles with no score (the mock wildcards) sit outside the zones, off the scale, and are
 * labelled "Wildcard" rather than given a %. Live Nova people have Nova's fit as their
 * score, so they sit on the scale like everyone else.
 */
export const UNSCORED_RADIUS = 440;
/** Guide rings drawn behind the graph, so distances can be compared. */
export const GUIDE_PERCENTS = [100, 75, 50, 25] as const;
/** Where each lit zone ends, from the inside out: a strong match, a good one, and one worth a try. */
export const ZONE_PERCENTS = [75, 50, 0] as const;

/** How match strength becomes distance: where 100% and 0% are, even when nobody is that strong or that weak. */
export type Scale = { at100: number; at0: number };
/** The scale never covers less than this, so that 43% and 40% don't look worlds apart. */
export const MIN_SPAN = 0.3;

const hasScore = (score: number | null | undefined): score is number => score != null && !Number.isNaN(score);
const clamp01 = (n: number) => Math.min(1, Math.max(0, n));

/** The scale that spreads these people over the whole space. With nobody to spread, it covers 0–100%. */
export function matchScale(scores: (number | null | undefined)[]): Scale {
  const known = scores.filter(hasScore).map(clamp01);
  let near = known.length ? Math.max(...known) : 1;
  let far = known.length ? Math.min(...known) : 0;
  if (near - far < MIN_SPAN) {
    // Too alike to fill the space: keep them around the middle of it, or as near as 0% and 100% allow.
    near = Math.min(1, Math.max(MIN_SPAN, (near + far + MIN_SPAN) / 2));
    far = near - MIN_SPAN;
  }
  const perPoint = (MATCH_RADIUS_MAX - MATCH_RADIUS_MIN) / (near - far);
  return { at100: MATCH_RADIUS_MIN - (1 - near) * perPoint, at0: MATCH_RADIUS_MAX + far * perPoint };
}

/** Distance from "You" for a match strength in [0, 1] (values outside are clamped). */
export function matchRadius(score: number | null | undefined, { at100, at0 }: Scale): number {
  if (!hasScore(score)) return UNSCORED_RADIUS;
  return at100 + (1 - clamp01(score)) * (at0 - at100);
}

/** From 1 for someone as close as a match gets to 0 for someone as far: how large and bright they are. */
export const closeness = (radius: number) => clamp01((MATCH_RADIUS_MAX - radius) / (MATCH_RADIUS_MAX - MATCH_RADIUS_MIN));

/** "82%" for display; null when there is no score. */
export function matchPercent(score: number | null | undefined): string | null {
  return hasScore(score) ? `${Math.round(clamp01(score) * 100)}%` : null;
}

/** Point at `radius` on the i-th of n evenly spaced angles (starting at the top). */
export function polar(i: number, n: number, radius: number, offset = -Math.PI / 2) {
  const a = offset + (2 * Math.PI * i) / Math.max(n, 1);
  return { fx: Math.cos(a) * radius, fy: Math.sin(a) * radius };
}

/** On screen, in pixels. */
export type Box = { l: number; r: number; t: number; b: number };
export const touch = (a: Box, b: Box) => a.l < b.r && b.l < a.r && a.t < b.b && b.t < a.b;
const within = (a: Box, b: Box) => a.l >= b.l && a.r <= b.r && a.t >= b.t && a.b <= b.b;

/** What lies over the graph (components/universe-screen.tsx), in pixels from its top left corner. */
export type View = {
  /** Where people may be: not under the header or the list. */
  area: Box;
  /** Where an open card may be: not over the lens buttons either. */
  card: Box;
  /** The title, the lens buttons, the doors and any messages. */
  overlays: Box[];
};

/** Someone's place on the graph, and the room to keep around them in screen pixels. */
export type ToFit = { x: number; y: number; room: Box };

/**
 * The largest scale, up to `max`, at which everyone is inside `area` and nobody is behind an
 * overlay, and where that puts "You". From left to right that is always the middle; up or
 * down, it's as near the middle as the farthest people above and below allow.
 */
export function fitView(people: ToFit[], { area, overlays }: Pick<View, "area" | "overlays">, max: number) {
  const x = (area.l + area.r) / 2;
  const middle = (area.t + area.b) / 2;
  const STEP = 6;
  const offsets = Array.from({ length: Math.ceil((area.b - area.t) / STEP) }, (_, i) => (i % 2 ? 1 : -1) * Math.ceil(i / 2) * STEP);
  const clear = (k: number, y: number) =>
    people.every(({ x: px, y: py, room }) => {
      const box = { l: x + px * k - room.l, r: x + px * k + room.r, t: y + py * k - room.t, b: y + py * k + room.b };
      return within(box, area) && !overlays.some((o) => touch(box, o));
    });
  const min = Math.min(0.2, max);
  for (let k = max; k > min; k *= 0.98) {
    const offset = offsets.find((o) => clear(k, middle + o));
    if (offset !== undefined) return { k, x, y: middle + offset };
  }
  return { k: min, x, y: middle };
}

export type Side = "below" | "right" | "left" | "above";

/** Space between a planet, with the ring drawn around it, and its card. */
export const CARD_GAP = 14;

/**
 * Where someone's card opens: below their planet, or above it or to the side near an edge.
 * It is always whole, inside `area`, and never covers their planet. It leaves the overlays and
 * how far they are from "You" (`distance`) uncovered when it can, the distance first if it can't
 * do both. It stays on the side it was on (`before`) while the planet moves, for as long as it
 * fits there.
 */
export function placeCard(
  planet: { x: number; y: number; r: number },
  card: { w: number; h: number },
  area: Box,
  overlays: Box[] = [],
  before?: Side,
  distance: Box[] = [],
): { x: number; y: number; side: Side } {
  const d = planet.r + CARD_GAP;
  const x = (left: number) => Math.max(area.l, Math.min(left, area.r - card.w));
  const y = (top: number) => Math.max(area.t, Math.min(top, area.b - card.h));
  const spots: Record<Side, { x: number; y: number; fits: boolean }> = {
    below: { x: x(planet.x - card.w / 2), y: y(planet.y + d), fits: planet.y + d + card.h <= area.b },
    above: { x: x(planet.x - card.w / 2), y: y(planet.y - d - card.h), fits: planet.y - d - card.h >= area.t },
    right: { x: x(planet.x + d), y: y(planet.y - card.h / 2), fits: planet.x + d + card.w <= area.r },
    left: { x: x(planet.x - d - card.w), y: y(planet.y - card.h / 2), fits: planet.x - d - card.w >= area.l },
  };
  // To the side, outwards first: most of the paths are in the middle of the graph.
  const outwards: Side[] = planet.x > (area.l + area.r) / 2 ? ["right", "left"] : ["left", "right"];
  const order: Side[] = [...(before ? [before] : []), "below", "above", ...outwards];
  const clearOf = (boxes: Box[]) => (side: Side) => {
    const spot = spots[side];
    return spot.fits && !boxes.some((o) => touch(o, { l: spot.x, r: spot.x + card.w, t: spot.y, b: spot.y + card.h }));
  };
  const side =
    order.find(clearOf([...overlays, ...distance])) ??
    order.find(clearOf(distance)) ??
    order.find(clearOf(overlays)) ??
    order.find(clearOf([])) ??
    outwards[1]; // inwards is the roomier side
  return { x: spots[side].x, y: spots[side].y, side };
}

/** A planet and the size of its label. Higher rank gets its label first. */
export type ToLabel = { id: string; x: number; y: number; r: number; w: number; h: number; rank: number };
export type Label = { side: Side; box: Box };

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
 * Where each label goes so that none touches another label, a planet, the edge of the panel
 * or anything lying over it (`overlays`). A label with no free spot is left out, except those in `focus`: they always show,
 * in place of whatever they cover. Focus doesn't move any other label, so pointing at
 * people doesn't make the names jump around.
 */
export function placeLabels(nodes: ToLabel[], panel: Box, focus: string[] = [], overlays: Box[] = []): Map<string, Label> {
  const placed = new Map<string, Label>();
  const fits = (n: ToLabel, { box }: Label) =>
    within(box, panel) &&
    !overlays.some((o) => touch(box, o)) &&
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
