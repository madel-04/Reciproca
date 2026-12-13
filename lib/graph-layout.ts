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
/**
 * Guide rings drawn behind the graph so distances can be read as percentages. Nearly everyone
 * is over 50%, so there they come every 10%.
 */
export const GUIDE_PERCENTS = [100, 90, 80, 70, 60, 50, 25] as const;
/** The two that are drawn stronger: the best there is, and halfway. */
export const MAIN_GUIDES: readonly number[] = [100, 50];

/** Distance from "You" for a match strength in [0, 1] (values outside are clamped). */
export function matchRadius(score: number | null | undefined): number {
  if (score == null || Number.isNaN(score)) return UNSCORED_RADIUS;
  const s = Math.min(1, Math.max(0, score));
  return MATCH_RADIUS_MIN + (1 - s) * (MATCH_RADIUS_MAX - MATCH_RADIUS_MIN);
}

/** Least space between two ring labels, centre to centre, in screen pixels. */
const GUIDE_LABEL_STEP = 20;
/** The rings that get a label at this zoom: all of them, or fewer where they are too close together to read. */
export function guideLabels(scale: number): number[] {
  const room = (percents: number[]) =>
    percents.every((p, i) => i === 0 || (matchRadius(p / 100) - matchRadius(percents[i - 1] / 100)) * scale >= GUIDE_LABEL_STEP);
  return [[...GUIDE_PERCENTS], [100, 80, 60, 25]].find(room) ?? [...MAIN_GUIDES];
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

type Point = { x: number; y: number };
/** A line as short straight pieces. `at` is how far along it each point is. */
export type Route = (Point & { at: number })[];
const PIECES = 24;

/**
 * How much the line from one person to the next bends, and which way: around "You", as an
 * orbit would. The farther around it has to go, the more it bends, so that a path between two
 * opposite sides doesn't run back through the middle.
 */
export function bendAround(from: Point, to: Point): number {
  const turn = Math.atan2(from.x * to.y - from.y * to.x, from.x * to.x + from.y * to.y);
  return Math.sign(turn) * (0.1 + (0.3 * Math.abs(turn)) / Math.PI);
}

/** The line through these places. `bends` has one number per leg: 0 is straight, and the sign is the way it turns. */
export function routeThrough(stops: Point[], bends: number[]): Route {
  const route: Route = [{ x: stops[0].x, y: stops[0].y, at: 0 }];
  bends.forEach((bend, leg) => {
    const [a, b] = [stops[leg], stops[leg + 1]];
    // Doubled, because the curve only goes halfway to its control point.
    const c = { x: (a.x + b.x) / 2 + (b.y - a.y) * bend * 2, y: (a.y + b.y) / 2 - (b.x - a.x) * bend * 2 };
    for (let i = 1; i <= PIECES; i++) {
      const t = i / PIECES;
      const [p, q, r] = [(1 - t) ** 2, 2 * t * (1 - t), t ** 2];
      const x = p * a.x + q * c.x + r * b.x;
      const y = p * a.y + q * c.y + r * b.y;
      const last = route[route.length - 1];
      route.push({ x, y, at: last.at + Math.hypot(x - last.x, y - last.y) });
    }
  });
  return route;
}

export const routeLength = (route: Route) => route[route.length - 1].at;

/** The part of a line between two distances along it. Empty when there is nothing between them. */
export function stretch(route: Route, from: number, to: number): Route {
  const start = Math.max(0, from);
  const end = Math.min(routeLength(route), to);
  if (end <= start) return [];
  const pointAt = (at: number) => {
    const i = Math.max(1, route.findIndex((p) => p.at >= at));
    const [a, b] = [route[i - 1], route[i]];
    const t = b.at > a.at ? (at - a.at) / (b.at - a.at) : 0;
    return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, at };
  };
  return [pointAt(start), ...route.filter((p) => p.at > start && p.at < end), pointAt(end)];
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
 * It is always whole, inside `area`, and never covers their planet. It leaves the overlays
 * uncovered when it can, and stays on the side it was on (`before`) while the planet moves,
 * for as long as it fits there.
 */
export function placeCard(
  planet: { x: number; y: number; r: number },
  card: { w: number; h: number },
  area: Box,
  overlays: Box[] = [],
  before?: Side,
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
  const free = (side: Side) => {
    const spot = spots[side];
    return spot.fits && !overlays.some((o) => touch(o, { l: spot.x, r: spot.x + card.w, t: spot.y, b: spot.y + card.h }));
  };
  const side = order.find(free) ?? order.find((s) => spots[s].fits) ?? outwards[1]; // inwards is the roomier side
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

/** Half the size of a ring label, with some air around it. */
const GUIDE_LABEL = { w: 16, h: 8 };
/** How far a ring label may slide along its ring, in radians. */
const GUIDE_SLIDE = 0.8;

/**
 * Where a ring's label goes: at `angle`, or sliding along the ring to the nearest place where it
 * touches nothing in `taken` (names and planets come first). Null when there is none. In screen pixels.
 */
export function placeGuideLabel(radius: number, angle: number, taken: Box[]): { x: number; y: number; box: Box } | null {
  const step = 6 / radius;
  for (let i = 0; i * step <= GUIDE_SLIDE; i++) {
    for (const a of i ? [angle + i * step, angle - i * step] : [angle]) {
      const x = Math.cos(a) * radius;
      const y = Math.sin(a) * radius;
      const box = { l: x - GUIDE_LABEL.w, r: x + GUIDE_LABEL.w, t: y - GUIDE_LABEL.h, b: y + GUIDE_LABEL.h };
      if (!taken.some((t) => touch(t, box))) return { x, y, box };
    }
  }
  return null;
}
