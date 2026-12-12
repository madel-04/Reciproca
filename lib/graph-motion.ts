// Motion for the Universe graph. Pure functions, shared by the graph and its tests.
//
// People fly out from "You" to their place one group at a time: your contacts, then the
// matches lens by lens. Whoever is already there never flies again. When new people change
// the spacing or the scale, they slide to their new place, and the guide rings with them.

import type { Scale } from "./graph-layout";

/** How long someone takes to fly from the centre to their place. */
export const FLY_MS = 800;
/** How long each group waits after the one before it sets off. */
export const GROUP_GAP_MS = 350;
/** How long a link and a name take to fade in, once the person has landed. */
export const FADE_MS = 350;
/** How long someone already on screen takes to slide to a new place. */
export const SLIDE_MS = 600;

type Place = { angle: number; radius: number };
export type Flight = { start: number; from: Place; to: Place; moved: number };
/** Someone with a place on the graph. Everyone in a group sets off together. */
export type Flyer = { id: string; group: string; home: { x: number; y: number } };

const clamp = (t: number) => Math.min(1, Math.max(0, t));
const easeOut = (t: number) => 1 - (1 - clamp(t)) ** 3;

function placeAt({ from, to, moved }: Flight, now: number): Place {
  const t = easeOut((now - moved) / SLIDE_MS);
  return { angle: from.angle + (to.angle - from.angle) * t, radius: from.radius + (to.radius - from.radius) * t };
}

/** The scale on its way from one to another. It moves like the people do, so the rings stay true to them. */
export type ScaleSlide = { from: Scale; to: Scale; moved: number };

export function scaleAt({ from, to, moved }: ScaleSlide, now: number): Scale {
  const t = easeOut((now - moved) / SLIDE_MS);
  return { at100: from.at100 + (to.at100 - from.at100) * t, at0: from.at0 + (to.at0 - from.at0) * t };
}

/** Sets off for a new scale from wherever it is now. The first one is there at once. */
export function slideScale(before: ScaleSlide | null, to: Scale, now: number): ScaleSlide {
  if (!before) return { from: to, to, moved: -Infinity };
  if (before.to.at100 === to.at100 && before.to.at0 === to.at0) return before;
  return { from: scaleAt(before, now), to, moved: now };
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
    const to = { angle: Math.atan2(f.home.y, f.home.x), radius: Math.hypot(f.home.x, f.home.y) };
    flights.set(f.id, { start, from: to, to, moved: start });
  }
  return flights;
}

/** The same flight with a new destination, reached the short way around from wherever they are. */
function headedTo(flight: Flight, home: Flyer["home"], now: number): Flight {
  const { x, y } = home;
  if (Math.hypot(Math.cos(flight.to.angle) * flight.to.radius - x, Math.sin(flight.to.angle) * flight.to.radius - y) < 0.01) return flight;
  const from = placeAt(flight, now);
  const turn = Math.atan2(y, x) - from.angle;
  const angle = from.angle + Math.atan2(Math.sin(turn), Math.cos(turn));
  return { ...flight, from, to: { angle, radius: Math.hypot(x, y) }, moved: now };
}

/**
 * Where someone is. `out` goes from 0 (still at the centre) to 1 (landed), and `landed`
 * from 0 to 1 as their link and name fade in after that.
 */
export function flightAt(flight: Flight, now: number) {
  const { angle, radius } = placeAt(flight, now);
  const out = easeOut((now - flight.start) / FLY_MS);
  return {
    x: Math.cos(angle) * radius * out,
    y: Math.sin(angle) * radius * out,
    out,
    landed: clamp((now - flight.start - FLY_MS) / FADE_MS),
  };
}

/** When nothing moves or fades any more. */
export const flightsEnd = (flights: Map<string, Flight>) =>
  Math.max(0, ...[...flights.values()].map((f) => Math.max(f.start + FLY_MS + FADE_MS, f.moved + SLIDE_MS)));
