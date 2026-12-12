// Runs the galaxy away from the page. Starting WebGL alone can take most of a second, and
// here nobody waits for it: the page shows the still picture and stays responsive.
import { createGalaxy, type Camera, type Galaxy } from "./galaxy";

export type Shot = "goal" | "gaps" | "universe";
export type ToGalaxy =
  | { type: "start"; canvas: OffscreenCanvas; origin: string; still: boolean; shot: Shot; width: number; height: number; dpr: number }
  | { type: "resize"; width: number; height: number; dpr: number }
  | { type: "shot"; shot: Shot };
/** Whether the canvas shows the galaxy, so the page knows when to swap the still for it. */
export type FromGalaxy = { live: boolean };

/**
 * One take across the whole app. Goal sees the galaxy whole, Gaps comes in over its arms,
 * and Universe dives through the core and out to open sky.
 */
const SHOTS: Record<"wide" | "tall", Record<Shot, Camera>> = {
  wide: {
    goal: { x: 0.755, y: 0.45, size: 0.66, tilt: 73, roll: 34 },
    gaps: { x: 0.86, y: 0.2, size: 1.15, tilt: 62, roll: 24 },
    universe: { x: 0.6, y: 0.42, size: 3.6, tilt: 48, roll: 10 },
  },
  // A phone has text from edge to edge, so the galaxy stays near the top.
  tall: {
    goal: { x: 0.68, y: 0.2, size: 0.36, tilt: 72, roll: 32 },
    gaps: { x: 0.8, y: 0.12, size: 0.6, tilt: 62, roll: 24 },
    universe: { x: 0.6, y: 0.3, size: 2, tilt: 48, roll: 10 },
  },
};
const CAMERA_MS = 1600;
const DIVE_MS = 900; // the way into Universe; the page fades the canvas out in the same time

const ease = (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2);
const between = (a: Camera, b: Camera, t: number): Camera => ({
  x: a.x + (b.x - a.x) * t,
  y: a.y + (b.y - a.y) * t,
  size: a.size * (b.size / a.size) ** t, // zooming by ratio looks even, by difference it doesn't
  tilt: a.tilt + (b.tilt - a.tilt) * t,
  roll: a.roll + (b.roll - a.roll) * t,
});

const tell = (message: FromGalaxy) => postMessage(message);

let galaxy: Galaxy | null = null;
let still = false;
let shot: Shot = "goal";
let view = { width: 1, height: 1 };
let from: Camera = SHOTS.wide.goal;
let camera = from;
let moveStart = -Infinity;
let raf = 0;
let last = 0;
let drawn = false;

const target = () => SHOTS[view.width < view.height * 1.1 ? "tall" : "wide"][shot];

function tick(now: number) {
  raf = 0;
  if (!galaxy) return;
  const t = still ? 1 : Math.min(1, (now - moveStart) / (shot === "universe" ? DIVE_MS : CAMERA_MS));
  const moving = t < 1;
  // 30 fps is plenty for a slow turn, and leaves the GPU to the rest of the page.
  if (moving || !drawn || now - last > 30) {
    last = now;
    camera = between(from, target(), ease(t));
    const ok = galaxy.frame(still ? 0 : now / 1000, camera);
    if (ok !== drawn) tell({ live: ok });
    drawn = ok;
  }
  // Nothing left to draw once it's out of sight, or when the visitor asked for no motion.
  if (drawn && !moving && (still || shot === "universe")) return;
  raf = requestAnimationFrame(tick);
}

function redraw() {
  last = 0;
  if (galaxy && !raf) raf = requestAnimationFrame(tick);
}

function resize(m: { width: number; height: number; dpr: number }) {
  view = m;
  if (moveStart === -Infinity) from = target();
  galaxy?.resize(m.width, m.height, m.dpr);
  redraw();
}

addEventListener("message", ({ data }: MessageEvent<ToGalaxy>) => {
  if (data.type === "start") {
    still = data.still;
    shot = data.shot;
    galaxy = createGalaxy(data.canvas, data.origin);
    resize(data);
  } else if (data.type === "resize") {
    resize(data);
  } else if (data.shot !== shot) {
    from = camera;
    shot = data.shot;
    moveStart = performance.now();
    redraw();
  }
});
