// The constellations around the Universe graph. They fill the sky the graph leaves free: the
// smaller it gets, the more of them light up. Real ones, roughly as they look in the sky, and
// pale, so that nobody takes their stars for people. Plain geometry, in screen pixels; the
// graph draws them (components/universe-graph.tsx).
import { touch, type Box } from "./graph-layout";

type Shape = {
  name: string;
  /** Each star: x and y from -1 to 1 with y going down, and how bright it is, from 1 to 3. */
  stars: [number, number, number][];
  /** Which stars each line joins, in the order it is drawn. */
  lines: [number, number][];
};

/** A line through all of these stars, one after the other. */
const chain = (...stars: number[]): [number, number][] => stars.slice(1).map((to, i) => [stars[i], to]);

export const SHAPES: Shape[] = [
  {
    name: "Ursa Major",
    stars: [[-1, -0.2, 2], [-0.58, -0.42, 2], [-0.26, -0.3, 3], [0.08, -0.14, 1], [0.2, 0.28, 2], [0.78, 0.36, 2], [0.86, -0.16, 3]],
    lines: [...chain(0, 1, 2, 3, 4, 5, 6), [6, 3]],
  },
  {
    name: "Orion",
    stars: [[-0.48, -0.66, 3], [0.36, -0.6, 2], [0.15, -0.07, 2], [0, 0, 2], [-0.15, 0.08, 2], [-0.34, 0.84, 2], [0.5, 0.76, 3], [-0.04, -1, 1]],
    lines: [[7, 0], [7, 1], [0, 4], [4, 3], [3, 2], [2, 1], [4, 5], [5, 6], [6, 2]],
  },
  {
    name: "Cygnus",
    stars: [[-0.5, -0.86, 3], [-0.2, -0.36, 2], [0.5, -0.56, 2], [-0.78, 0.14, 2], [0.16, 0.22, 1], [0.56, 0.9, 2]],
    lines: [[0, 1], [1, 4], [4, 5], [3, 1], [1, 2]],
  },
  {
    name: "Cassiopeia",
    stars: [[-1, -0.28, 2], [-0.5, 0.36, 2], [-0.04, -0.08, 3], [0.46, 0.44, 2], [0.96, -0.36, 2]],
    lines: chain(0, 1, 2, 3, 4),
  },
  {
    name: "Scorpius",
    stars: [[0.84, -0.82, 2], [0.96, -0.5, 2], [0.88, -0.16, 1], [0.44, -0.38, 3], [0.28, -0.1, 1], [0.14, 0.26, 2], [0.06, 0.56, 1], [-0.02, 0.84, 1], [-0.32, 0.96, 1], [-0.68, 0.84, 2], [-0.8, 0.54, 1], [-0.58, 0.36, 3]],
    lines: [[0, 3], [1, 3], [2, 3], ...chain(3, 4, 5, 6, 7, 8, 9, 10, 11)],
  },
  {
    name: "Lyra",
    stars: [[-0.14, -0.92, 3], [0.1, -0.44, 1], [-0.36, -0.34, 1], [-0.12, 0.8, 2], [0.38, 0.66, 2]],
    lines: [...chain(0, 1, 2, 3, 4), [4, 1]],
  },
  {
    name: "Leo",
    stars: [[0.6, 0.52, 3], [0.54, 0.14, 1], [0.32, -0.12, 2], [0.4, -0.46, 1], [0.7, -0.66, 1], [0.92, -0.46, 2], [-0.58, -0.12, 2], [-1, 0.3, 2], [-0.54, 0.34, 1]],
    lines: [...chain(5, 4, 3, 2, 1, 0), [0, 8], [8, 7], [7, 6], [6, 2], [6, 8]],
  },
  {
    name: "Gemini",
    stars: [[-0.34, -0.96, 3], [0.28, -0.9, 3], [-0.32, -0.36, 1], [0.3, -0.26, 1], [-0.6, 0.52, 2], [-0.78, 0.92, 1], [0.24, 0.5, 2], [0.5, 0.88, 2]],
    lines: [[0, 2], [2, 4], [4, 5], [2, 3], [1, 3], [3, 6], [6, 7]],
  },
  {
    name: "Corona Borealis",
    stars: [[-0.86, -0.36, 1], [-0.68, 0.14, 1], [-0.3, 0.44, 3], [0.16, 0.46, 2], [0.56, 0.22, 1], [0.8, -0.2, 1]],
    lines: chain(0, 1, 2, 3, 4, 5),
  },
  {
    name: "Pegasus",
    stars: [[-0.3, -0.5, 3], [0.46, -0.42, 2], [0.4, 0.42, 2], [-0.36, 0.34, 2], [-0.7, -0.68, 2], [-1, -0.9, 2], [0.72, 0.58, 1], [0.98, 0.3, 2]],
    lines: [...chain(5, 4, 0, 1, 2, 3), [3, 0], [2, 6], [6, 7]],
  },
  {
    name: "Taurus",
    stars: [[-1, -0.66, 2], [-0.9, -0.16, 2], [-0.06, 0.08, 3], [0.06, 0.22, 1], [0.18, 0.12, 1], [0.04, -0.08, 1], [0.52, 0.4, 1], [0.92, 0.62, 1]],
    lines: [[0, 5], [5, 4], [4, 3], [3, 2], [2, 1], [4, 6], [6, 7]],
  },
  {
    name: "Delphinus",
    stars: [[-0.24, -0.6, 2], [0.2, -0.46, 2], [0.1, 0, 2], [-0.36, -0.1, 1], [0.3, 0.76, 2]],
    lines: [...chain(0, 1, 2, 3, 0), [2, 4]],
  },
];

export type Constellation = {
  /** Centre and reach from it. */
  x: number;
  y: number;
  r: number;
  stars: { x: number; y: number; bright: number }[];
  lines: [number, number][];
};

/**
 * A constellation in every part of the panel, always the same ones in the same places. They're
 * spread over all of it, the middle too, and it's the graph that hides those it covers.
 */
export function constellationsFor({ l, r, t, b }: Box): Constellation[] {
  const [w, h] = [r - l, b - t];
  if (w <= 0 || h <= 0) return [];
  const cols = w > h * 1.1 ? 4 : w > h * 0.8 ? 3 : 2;
  const rows = SHAPES.length / cols;
  const cell = { w: w / cols, h: h / rows };
  const reach = Math.min(110, Math.min(cell.w, cell.h) * 0.4);
  return SHAPES.map((shape, i) => {
    const [col, row] = [i % cols, Math.floor(i / cols)];
    // Off the grid a little, each its own way, or they'd look like wallpaper.
    const x = l + (col + 0.5 + Math.sin(i * 2.4 + 1) * 0.1) * cell.w;
    const y = t + (row + 0.5 + Math.cos(i * 4.1) * 0.1) * cell.h;
    const size = reach * (0.82 + 0.18 * Math.sin(i * 1.7));
    const lean = Math.sin(i * 3.3) * 0.35;
    const [cos, sin] = [Math.cos(lean) * size, Math.sin(lean) * size];
    const stars = shape.stars.map(([sx, sy, bright]) => ({ x: x + sx * cos - sy * sin, y: y + sx * sin + sy * cos, bright }));
    return { x, y, r: Math.max(...stars.map((s) => Math.hypot(s.x - x, s.y - y))), stars, lines: shape.lines };
  });
}

/** Whether a constellation shows: all of it, and only when it's clear of the graph and of whatever lies over it. */
export function isClear({ x, y, r }: Constellation, graph: { x: number; y: number; r: number }, overlays: Box[]): boolean {
  const box = { l: x - r, r: x + r, t: y - r, b: y + r };
  return Math.hypot(x - graph.x, y - graph.y) > graph.r + r && !overlays.some((o) => touch(box, o));
}

export type LooseStar = { x: number; y: number; r: number; alpha: number; color: string; pace: number };

/** Pale blue most of them, and a few warmer or bluer, as in a real sky. */
const TINTS = ["#F4F8FF", "#F4F8FF", "#BFDDF5", "#BFDDF5", "#9CC9FF", "#FFE3C2"];
/** One star for every so many square pixels, so a large screen isn't emptier than a small one. */
const SPACING = 2000;
const MOST_STARS = 900;

/** Small stars scattered over the whole panel, always in the same places. A few are larger and brighter. */
export function looseStarsFor({ l, r, t, b }: Box): LooseStar[] {
  const [w, h] = [r - l, b - t];
  if (w <= 0 || h <= 0) return [];
  // Spreads points evenly without a pattern (the R2 sequence), which plain chance doesn't: it leaves clumps and holes.
  const part = (n: number) => n - Math.floor(n);
  return Array.from({ length: Math.min(MOST_STARS, Math.round((w * h) / SPACING)) }, (_, i) => {
    const chance = part(Math.sin(i * 127.1 + 3.7) * 43758.5453);
    const other = part(Math.sin(i * 269.5 + 1.3) * 24634.6345);
    const large = chance ** 7;
    return {
      x: l + part(0.5 + i * 0.7548776662 + (other - 0.5) * 0.03) * w,
      y: t + part(0.5 + i * 0.5698402909 + (chance - 0.5) * 0.04) * h,
      r: 0.5 + chance * 0.4 + large * 0.9,
      alpha: 0.34 + other * 0.36 + large * 0.3,
      color: TINTS[Math.floor(other * TINTS.length)],
      pace: 0.5 + chance * 1.6,
    };
  });
}
