// Motion for the Universe graph. Pure functions, shared by the graph and its tests.
//
// Everyone starts out as a star of the galaxy behind the screen (lib/crowd.ts) and goes around
// to their place, one group at a time: your contacts, then the matches lens by lens. Their line
// goes with them. Whoever is already there never flies again. When new people change the
// spacing, they slide around their orbit to make room.
//
// Once someone has landed, the line to them lights up: first from "You" to your contact, then
// on to the match. After that, light keeps flowing along the warm paths, and the lines to
// people with no path only breathe (#69).

/** How long someone takes to get to their place. */
export const FLY_MS = 1150;
/** How long each group waits after the one before it sets off. */
export const GROUP_GAP_MS = 130;
/** How long a name takes to fade in, once the person has landed. */
export const FADE_MS = 350;
/** How long a line takes to light up from one person to the next. */
export const DRAW_MS = 600;
/** How fast light flows along a warm path, in graph units per millisecond. */
export const FLOW_SPEED = 0.1;
/** How long after one light the next one leaves "You". Short enough that every path always has one on it. */
export const FLOW_GAP_MS = 1800;
/** How long a line with no path takes to breathe in and out. */
export const BREATH_MS = 4200;
/** How long someone already on screen takes to slide to a new place. */
export const SLIDE_MS = 600;

type Place = { angle: number; radius: number };
/** `origin` is where they set off from; `from` and `to` are for when their place changes later. */
export type Flight = { start: number; origin: Place; from: Place; to: Place; moved: number };
/** Someone with a place on the graph, who comes from a star, or else from "You". Everyone in a group sets off together. */
export type Flyer = { id: string; group: string; home: { x: number; y: number }; star?: { x: number; y: number } };

const clamp = (t: number) => Math.min(1, Math.max(0, t));
const easeOut = (t: number) => 1 - (1 - clamp(t)) ** 3;
/** Slow to set off and slow to arrive. */
const easeInOut = (t: number) => (clamp(t) < 0.5 ? 4 * clamp(t) ** 3 : 1 - (2 - 2 * clamp(t)) ** 3 / 2);
const polarOf = ({ x, y }: { x: number; y: number }): Place => ({ angle: Math.atan2(y, x), radius: Math.hypot(x, y) });
/** The short way around from one angle to another. */
const turnTo = (from: number, to: number) => Math.atan2(Math.sin(to - from), Math.cos(to - from));

function placeAt({ from, to, moved }: Flight, now: number): Place {
  const t = easeOut((now - moved) / SLIDE_MS);
  return { angle: from.angle + (to.angle - from.angle) * t, radius: from.radius + (to.radius - from.radius) * t };
}

/**
 * The flights for the people now on the graph, given the ones so far. New people set off in
 * the order of their groups in `flyers`. Lenses load in any order, so anyone still waiting
 * for their turn is put back in line with them.
 */
export function planFlights(before: Map<string, Flight>, flyers: Flyer[], now: number): Map<string, Flight> {
  const flights = new Map<string, Flight>();
  const waiting: Flyer[] = [];
  let next = now;
  for (const f of flyers) {
    const flight = before.get(f.id);
    if (!flight || flight.start > now) {
      waiting.push(f);
      continue;
    }
    next = Math.max(next, flight.start + GROUP_GAP_MS);
    flights.set(f.id, headedTo(flight, f.home, now));
  }
  const starts = new Map<string, number>();
  for (const f of waiting) {
    let start = starts.get(f.group);
    if (start === undefined) {
      start = next;
      starts.set(f.group, start);
      next += GROUP_GAP_MS;
    }
    const to = polarOf(f.home);
    const origin = f.star ? polarOf(f.star) : { angle: to.angle, radius: 0 };
    flights.set(f.id, { start, origin, from: to, to, moved: start });
  }
  return flights;
}

/** The same flight with a new destination, reached the short way around from wherever they are. */
function headedTo(flight: Flight, home: Flyer["home"], now: number): Flight {
  const { x, y } = home;
  if (Math.hypot(Math.cos(flight.to.angle) * flight.to.radius - x, Math.sin(flight.to.angle) * flight.to.radius - y) < 0.01) return flight;
  const from = placeAt(flight, now);
  const to = polarOf(home);
  return { ...flight, from, to: { angle: from.angle + turnTo(from.angle, to.angle), radius: to.radius }, moved: now };
}

/**
 * Where someone is. `out` goes from 0 (still a star) to 1 (landed), and `landed` from 0 to 1 as
 * their name fades in after that. They go around "You", as they did in the galaxy.
 */
export function flightAt(flight: Flight, now: number) {
  const place = placeAt(flight, now);
  const { origin } = flight;
  const out = easeInOut((now - flight.start) / FLY_MS);
  const angle = origin.angle + turnTo(origin.angle, place.angle) * out;
  const radius = origin.radius + (place.radius - origin.radius) * out;
  return {
    x: Math.cos(angle) * radius,
    y: Math.sin(angle) * radius,
    out,
    landed: clamp((now - flight.start - FLY_MS) / FADE_MS),
  };
}

/** When the line to someone starts to light up: once they land and, through a contact, once the light has got that far. */
const lineStart = (to: Flight, via?: Flight): number => Math.max(to.start + FLY_MS, via ? lineStart(via) + DRAW_MS : 0);

/** How much of the line to someone is lit, from 0 to 1. `via` is the contact it comes from. */
export function drawnAt(to: Flight, now: number, via?: Flight): number {
  const t = clamp((now - lineStart(to, via)) / DRAW_MS);
  return t * t * (3 - 2 * t);
}

/** How far from "You" each light on a warm path is. The first one leaves when the whole line is lit. */
export function flowAt(length: number, to: Flight, now: number, via?: Flight): number[] {
  const since = now - lineStart(to, via) - DRAW_MS;
  if (since < 0 || !Number.isFinite(since)) return [];
  const lights: number[] = [];
  for (let age = since % FLOW_GAP_MS; age <= since && age * FLOW_SPEED < length; age += FLOW_GAP_MS) lights.push(age * FLOW_SPEED);
  return lights;
}

/** From 0 to 1 and back, over and over. `offset` (0 to 1) keeps lines from breathing all at once. */
export const breathAt = (now: number, offset: number) => (1 - Math.cos(2 * Math.PI * (now / BREATH_MS + offset))) / 2;
