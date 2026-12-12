// The people in the galaxy: who they are and where they are at any moment. Plain numbers, with
// no WebGL, because two things need them: the galaxy that draws them (lib/galaxy.ts), and the
// Universe graph, where some of them turn into your contacts and matches.
import { LENSES, WILDCARD_COLOR } from "./types";

const YOU = "#7FD4FF"; // --primary in app/globals.css
const ORBITS = 17;
const RING_SIDES = 120;
/** How near two people must be for a line to join them. */
export const REACH = 0.27;
/** Numbers for each person and each line, as the shaders read them. */
export const NUMBERS = 10;
/** Which of a person's numbers is their size. */
export const SIZE_AT = 3;

type RGB = [number, number, number];
export const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255) as RGB;
const mix = (a: RGB, b: RGB, t: number) => a.map((v, i) => v + (b[i] - v) * t) as RGB;

/** Someone who stands out in the galaxy: larger, with a glow and lines to whoever is near. */
export type Star = {
  /** Which row of `people` they are. */
  person: number;
  /** Their orbit, in disc radii. */
  r: number;
  /** Where on it they are at 0 seconds, and how fast they go. Counterclockwise, in radians. */
  angle: number;
  pace: number;
  /** The colour of the lens whose part of the disc they are in. */
  color: string;
};

function random(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Always the same crowd: the numbers the two shaders read, and those of them who stand out. */
export function peopleTheOrbits() {
  const rnd = random(21);
  const turn = 2 * Math.PI;
  const you = rgb(YOU);
  // Each lens keeps to its own part of the disc, with strangers mixed in.
  const around = [...LENSES.map((l) => l.color), WILDCARD_COLOR];
  const people: number[] = [];
  const lines: number[] = [];
  const stars: Star[] = [];

  for (let k = 0; k < ORBITS; k++) {
    const r = 0.17 + k * 0.052;
    const places = Math.round(16 + r * 92);
    for (let i = 0; i < RING_SIDES; i++) {
      lines.push(r, (i / RING_SIDES) * turn, 0, 0, r, ((i + 1) / RING_SIDES) * turn, 0, 0.957, 0.973, 1);
    }
    for (let i = 0; i < places; i++) {
      if (rnd() < 0.2) continue; // gaps, or the orbits look like beads on a string
      const angle = ((i + rnd() * 0.55) / places) * turn + k * 0.37;
      const part = (((angle / turn + (rnd() - 0.5) * 0.3 - k * 0.018) % 1) + 1) % 1;
      const large = rnd() ** 15;
      const size = 1.15 + rnd() * 0.9 + large * 5.5;
      const color = around[Math.floor(part * around.length)];
      const twinkle = rnd() * turn;
      const late = rnd() * 0.5;
      let pace = turn / (170 + r * 110); // a slow turn, slower still farther out
      const stands = size > 2.9;
      if (stands) {
        pace *= 1 + (rnd() - 0.35) * 1.5; // their own pace, so they meet new people
        stars.push({ person: people.length / NUMBERS, r, angle, pace, color });
      }
      people.push(r, angle, pace, size, ...shade(color, r), twinkle, late, stands ? 1 : 0);
    }
  }
  stars.forEach((p, i) => {
    for (const o of stars.slice(i + 1)) {
      if (Math.abs(p.r - o.r) < REACH) lines.push(p.r, p.angle, p.pace, 1, o.r, o.angle, o.pace, ...shade(p.color, p.r));
    }
    if (p.r < 0.52) lines.push(0, 0, 0, 2, p.r, p.angle, p.pace, ...you);
  });
  for (let i = 0; i < RING_SIDES; i++) {
    lines.push(0, (i / RING_SIDES) * turn, 0, 3, 0, ((i + 1) / RING_SIDES) * turn, 0, ...you);
  }
  return { people: new Float32Array(people), lines: new Float32Array(lines), stars };

  /** Nearer the middle, everyone takes on some of your light. */
  function shade(color: string, r: number) {
    return mix(rgb(color), you, Math.max(0, 0.65 - r) * 0.9);
  }
}

type Point = { x: number; y: number };

/** Where a star is after so many seconds, seen from straight above, with y going down as on a canvas. */
export function starAt({ r, angle, pace }: Star, seconds: number, discRadius: number): Point {
  const a = angle + pace * seconds;
  return { x: Math.cos(a) * r * discRadius, y: -Math.sin(a) * r * discRadius };
}

/** Someone on the graph who needs a star to come from. */
export type Part = { id: string; home: Point; color: string };
export type Cast = Map<string, { star: Star; from: Point }>;

/**
 * Which star each person comes from: one nearby, in their own colour if there is one, and
 * never the same for two people. Whoever already has one keeps it.
 */
export function castStars(before: Cast, parts: Part[], stars: Star[], seconds: number, discRadius: number): Cast {
  const cast: Cast = new Map(before);
  const taken = new Set([...before.values()].map((c) => c.star.person));
  for (const { id, home, color } of parts) {
    if (cast.has(id)) continue;
    let best: { star: Star; from: Point; cost: number } | null = null;
    for (const star of stars) {
      if (taken.has(star.person)) continue;
      const from = starAt(star, seconds, discRadius);
      const cost = Math.hypot(from.x - home.x, from.y - home.y) + (star.color === color ? 0 : discRadius / 2);
      if (!best || cost < best.cost) best = { star, from, cost };
    }
    if (!best) break; // a crowd this size never runs out, but nobody needs a star to be on the graph
    taken.add(best.star.person);
    cast.set(id, { star: best.star, from: best.from });
  }
  return cast;
}
