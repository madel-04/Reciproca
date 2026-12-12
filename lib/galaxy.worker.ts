// Runs the galaxy away from the page. Starting WebGL alone can take most of a second, and
// here nobody waits for it: the page shows the sky and stays responsive.
import { AT_REST, createGalaxy, ENTRANCE, type Camera, type Galaxy } from "./galaxy";
import type { FromGraph } from "./galaxy-stage";

export type Shot = "goal" | "gaps" | "universe";
export type ToGalaxy =
  | { type: "start"; canvas: OffscreenCanvas; stillAt: number; still: boolean; shot: Shot; width: number; height: number; dpr: number }
  | { type: "resize"; width: number; height: number; dpr: number }
  | { type: "shot"; shot: Shot }
  | FromGraph;
export type FromGalaxy =
  /** Whether the canvas shows the galaxy; if not, the page shows the still picture instead. `zeroAt` is when its clock was at 0 (Date.now()). */
  | { type: "live"; live: boolean; zeroAt: number }
  /** Whether it has faded out completely, so the page can stop showing the canvas. */
  | { type: "dark"; dark: boolean };

/**
 * One take across the whole app. Goal sees the galaxy whole, Gaps comes in over the crowd,
 * and Universe rises until it looks straight down on it, which is how the graph is drawn. From
 * there the graph says where its centre is (lib/galaxy-stage.ts), and takes over.
 */
const SHOTS: Record<"wide" | "tall", Record<Shot, Camera>> = {
  wide: {
    goal: { x: 0.77, y: 0.49, size: 0.58, tilt: 54, roll: 30, dot: 1 },
    gaps: { x: 0.86, y: 0.2, size: 1.15, tilt: 62, roll: 24, dot: 1.45 },
    universe: { x: 0.5, y: 0.56, size: 0.42, tilt: 0, roll: 0, dot: 1.15 },
  },
  // A phone has text from edge to edge, so the galaxy stays near the top.
  tall: {
    goal: { x: 0.8, y: 0.19, size: 0.29, tilt: 54, roll: 30, dot: 0.6 },
    gaps: { x: 0.8, y: 0.12, size: 0.6, tilt: 62, roll: 24, dot: 0.9 },
    universe: { x: 0.5, y: 0.5, size: 0.2, tilt: 0, roll: 0, dot: 0.7 },
  },
};
const CAMERA_MS = 1600;
/** How hard the camera is pulled into Universe, per second. The graph waits for it (SETTLE_MS there). */
const PULL = 7.5;
/** How long the galaxy takes to fade out, or back in. */
const FADE_MS = 1400;

const ease = (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2);
const between = (a: Camera, b: Camera, t: number): Camera => ({
  x: a.x + (b.x - a.x) * t,
  y: a.y + (b.y - a.y) * t,
  size: a.size * (b.size / a.size) ** t, // zooming by ratio looks even, by difference it doesn't
  tilt: a.tilt + (b.tilt - a.tilt) * t,
  roll: a.roll + (b.roll - a.roll) * t,
  dot: a.dot + (b.dot - a.dot) * t,
});

const KEYS = ["x", "y", "size", "tilt", "roll", "dot"] as const;
/**
 * Pulls the camera towards a place that may still change: people arrive and the graph makes
 * room for them. It never jumps or starts over, and returns whether it's still on its way.
 */
function pull(camera: Camera, speed: Camera, to: Camera, dt: number): boolean {
  const left = Math.exp(-PULL * dt);
  let moving = false;
  for (const key of KEYS) {
    // Size by ratio, like between().
    const [at, goal] = key === "size" ? [Math.log(camera.size), Math.log(to.size)] : [camera[key], to[key]];
    const away = at - goal;
    const push = (speed[key] + PULL * away) * dt;
    const next = goal + (away + push) * left;
    speed[key] = (speed[key] - PULL * push) * left;
    camera[key] = key === "size" ? Math.exp(next) : next;
    if (Math.abs(next - goal) > (key === "tilt" || key === "roll" ? 0.05 : 0.0005)) moving = true;
  }
  return moving;
}

const tell = (message: FromGalaxy) => postMessage(message);

let galaxy: Galaxy | null = null;
let still = false;
/** When the page gives up waiting and shows the still picture (Date.now()). */
let stillAt = 0;
/** When the entrance began; null until the first frame. */
let born: number | null = null;
let shot: Shot = "goal";
let view = { width: 1, height: 1 };
let from: Camera = SHOTS.wide.goal;
let camera: Camera = { ...from };
let moveStart = -Infinity;
/** Only in Universe: where the graph wants the camera, and how fast it's moving (see pull). */
let aimed: { x: number; y: number; radius: number } | null = null;
let speed: Camera = { x: 0, y: 0, size: 0, tilt: 0, roll: 0, dot: 0 };
/** How much of the galaxy is left, and how much there should be. */
let level = 1;
let levelTo = 1;
let dark = false;
/** When the frame before this one was, drawn or not. */
let before = 0;
let raf = 0;
let last = 0;
let drawn = false;

function target(): Camera {
  const camera = SHOTS[view.width < view.height * 1.1 ? "tall" : "wide"][shot];
  if (shot === "universe" && aimed) {
    return { ...camera, x: aimed.x / view.width, y: aimed.y / view.height, size: aimed.radius / view.height };
  }
  if (view.width < view.height * 1.1) return camera;
  if (shot !== "goal") return camera;
  // The card ends near the middle of any window. On one wider than 16:10 the galaxy comes in
  // towards it, or the gap between them would grow.
  const wider = Math.max(1, view.width / view.height / 1.6);
  return { ...camera, x: 0.5 + (camera.x - 0.5) / wider };
}

function tick(now: number) {
  raf = 0;
  if (!galaxy) return;
  const dt = Math.min(now - before, 50) / 1000; // after a pause, carry on from where it was
  before = now;
  const t = still ? 1 : Math.min(1, (now - moveStart) / CAMERA_MS);
  let moving = t < 1;
  if (shot === "universe" && !still) moving = pull(camera, speed, target(), dt);
  else camera = between(from, target(), ease(t));
  const fading = level !== levelTo;
  if (fading) level = level < levelTo ? Math.min(levelTo, level + (dt * 1000) / FADE_MS) : Math.max(levelTo, level - (dt * 1000) / FADE_MS);
  // If the still picture is already up there's no entrance, or the people in it would jump
  // back to the centre.
  const begin = still || Date.now() > stillAt ? AT_REST : 0;
  const seconds = still || born === null ? begin : (now - born) / 1000;
  // 30 fps is plenty for a slow turn, and leaves the GPU to the rest of the page.
  if (moving || fading || seconds < ENTRANCE || !drawn || now - last > 30) {
    last = now;
    const ok = galaxy.frame(seconds, camera, level * level * (3 - 2 * level));
    if (ok) born ??= now - begin * 1000;
    if (ok !== drawn) tell({ type: "live", live: ok, zeroAt: performance.timeOrigin + (born ?? now) });
    drawn = ok;
  }
  if (dark !== (level === 0)) {
    dark = level === 0;
    tell({ type: "dark", dark });
  }
  // Nothing left to draw once it has faded, or when the visitor asked for no motion.
  if (drawn && !moving && (still || (dark && levelTo === 0))) return;
  raf = requestAnimationFrame(tick);
}

function redraw() {
  last = 0;
  if (!raf) before = performance.now();
  if (galaxy && !raf) raf = requestAnimationFrame(tick);
}

function resize(m: { width: number; height: number; dpr: number }) {
  view = m;
  if (moveStart === -Infinity) {
    from = target();
    camera = { ...from };
  }
  galaxy?.resize(m.width, m.height, m.dpr);
  redraw();
}

addEventListener("message", ({ data }: MessageEvent<ToGalaxy>) => {
  if (data.type === "start") {
    still = data.still;
    stillAt = data.stillAt;
    shot = data.shot;
    galaxy = createGalaxy(data.canvas);
    if (!galaxy) tell({ type: "live", live: false, zeroAt: 0 });
    resize(data);
  } else if (data.type === "resize") {
    resize(data);
  } else if (data.type === "aim") {
    aimed = data;
    redraw();
  } else if (data.type === "hide") {
    galaxy?.hide(data.people);
    redraw();
  } else if (data.type === "fade") {
    levelTo = data.to;
    redraw();
  } else if (data.shot !== shot) {
    from = { ...camera };
    camera = { ...camera };
    speed = { x: 0, y: 0, size: 0, tilt: 0, roll: 0, dot: 0 };
    // Whoever was on the graph goes back to the crowd.
    if (shot === "universe") galaxy?.hide([]);
    aimed = null;
    levelTo = 1;
    shot = data.shot;
    moveStart = performance.now();
    redraw();
  }
});
