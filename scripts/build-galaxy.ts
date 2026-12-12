// Paints the pictures the background needs: the galaxy's disc seen from above, once as
// light and once as dust (lib/galaxy.ts tilts and turns them), and the open sky behind it.
//
//   npm run build-galaxy
//
// Everything is computed here, no photo is used. The result is committed, so only run it
// again after changing the look. public/space/galaxy.webp is a screenshot of the Goal
// screen's background at 1600x1000, with reduced motion on and the page hidden: retake it
// too, so it matches the live galaxy that fades in over it. sharp comes with Next.
import { mkdirSync } from "node:fs";
import path from "node:path";
import sharp from "sharp";

const OUT = path.join(process.cwd(), "public", "space");
const DISC = 2048;

type RGB = [number, number, number];

const clamp = (x: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, x));
const smooth = (from: number, to: number, x: number) => {
  const t = clamp((x - from) / (to - from));
  return t * t * (3 - 2 * t);
};
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

function random(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---- Gradient noise, roughly -1 to 1.
const PERM = new Uint8Array(512);
{
  const rnd = random(11);
  const p = Array.from({ length: 256 }, (_, i) => i);
  for (let i = 255; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [p[i], p[j]] = [p[j], p[i]];
  }
  for (let i = 0; i < 512; i++) PERM[i] = p[i & 255];
}
const fade = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);
function grad(h: number, x: number, y: number, z: number) {
  const u = (h & 15) < 8 ? x : y;
  const v = (h & 15) < 4 ? y : (h & 13) === 12 ? x : z;
  return (h & 1 ? -u : u) + (h & 2 ? -v : v);
}
function noise(x: number, y: number, z: number) {
  const fx = Math.floor(x), fy = Math.floor(y), fz = Math.floor(z);
  const X = fx & 255, Y = fy & 255, Z = fz & 255;
  x -= fx;
  y -= fy;
  z -= fz;
  const u = fade(x), v = fade(y), w = fade(z);
  const A = PERM[X] + Y, B = PERM[X + 1] + Y;
  const AA = PERM[A] + Z, AB = PERM[A + 1] + Z, BA = PERM[B] + Z, BB = PERM[B + 1] + Z;
  const near = lerp(
    lerp(grad(PERM[AA], x, y, z), grad(PERM[BA], x - 1, y, z), u),
    lerp(grad(PERM[AB], x, y - 1, z), grad(PERM[BB], x - 1, y - 1, z), u),
    v,
  );
  const far = lerp(
    lerp(grad(PERM[AA + 1], x, y, z - 1), grad(PERM[BA + 1], x - 1, y, z - 1), u),
    lerp(grad(PERM[AB + 1], x, y - 1, z - 1), grad(PERM[BB + 1], x - 1, y - 1, z - 1), u),
    v,
  );
  return lerp(near, far, w);
}
function fbm(x: number, y: number, z: number, octaves: number) {
  let sum = 0, amp = 0.5;
  for (let i = 0; i < octaves; i++) {
    sum += amp * noise(x, y, z);
    x = x * 2.03 + 11.3;
    y = y * 2.03 + 5.7;
    z = z * 2.03 + 3.1;
    amp *= 0.52;
  }
  return sum;
}
/** Thin bright threads where the noise crosses zero, 0 to 1. */
function ridges(x: number, y: number, z: number, octaves: number) {
  let sum = 0, amp = 0.5, total = 0;
  for (let i = 0; i < octaves; i++) {
    const n = 1 - Math.min(1, Math.abs(noise(x, y, z)) * 2.4);
    sum += amp * n * n;
    total += amp;
    x = x * 2.07 + 7.9;
    y = y * 2.07 + 2.3;
    z = z * 2.07 + 13.7;
    amp *= 0.6;
  }
  return sum / total;
}

// ---- The disc, from above. The edge of the picture is r = 1.
const WIND = 3.5; // how tightly the arms are wound: higher is tighter
const CREAM: RGB = [1.0, 0.82, 0.6];
const HAZE: RGB = [0.62, 0.68, 0.92];
const BLUE: RGB = [0.46, 0.68, 1.0];
const PINK: RGB = [1.0, 0.42, 0.56];

function disc(x: number, y: number): { light: RGB; dust: number } {
  const r = Math.hypot(x, y);
  if (r > 0.995) return { light: [0, 0, 0], dust: 0 };
  const lr = Math.log(Math.max(r, 0.012));
  const a = Math.atan2(y, x);
  // Unwinds the spiral, so noise sampled here is stretched along the arms.
  const along = a + WIND * lr;
  const c = Math.cos(along) + 0.37, s = Math.sin(along) + 0.61; // off the noise grid's axes, which would show

  const bend = fbm(x * 2.3 + 5, y * 2.3, 1.7, 3) * 1.5;
  const wave = 0.5 + 0.5 * Math.cos(2 * along + bend);
  const spur = 0.5 + 0.5 * Math.cos(5 * along + bend * 2.2 + 1.3);
  const arm = clamp(Math.pow(wave, 1.8) * 0.8 + Math.pow(spur, 3) * 0.4 * smooth(0.2, 0.6, r));

  const streaks = fbm(c * 1.7, s * 1.7, lr * 9, 5);
  const tufts = fbm(x * 15, y * 15, 4.2, 5);
  const edge = smooth(0.99, 0.6, r + fbm(x * 3, y * 3, 9.1, 3) * 0.24) * smooth(0.99, 0.86, r);

  // Old stars: smooth and warm, they fill the disc. Young ones: blue, only along the arms.
  const old = (Math.exp(-r / 0.15) * 1.15 + Math.exp(-r / 0.34) * 0.36) * (0.72 + 0.5 * arm + streaks * 0.5) * edge;
  const youngBand = smooth(0.13, 0.46, r) * edge;
  const young = youngBand * Math.pow(arm, 1.4) * clamp(0.42 + streaks * 1.15 + tufts * 1.25, 0, 1.5) * 0.5;
  const clumps = youngBand * arm * Math.pow(clamp(fbm(x * 46, y * 46, 7.7, 2) * 2.1 + tufts * 0.6 - 0.14), 2) * 1.9;
  const nurseries = youngBand * arm * Math.pow(clamp(fbm(x * 27 + 40, y * 27, 2.9, 2) * 2.6 - 0.5), 2) * 1.1;

  const warmth = smooth(0.5, 0.12, r);
  const light = [0, 1, 2].map((k) => {
    const oldColour = lerp(HAZE[k], CREAM[k], warmth);
    const clumpColour = lerp(BLUE[k], 1, 0.45);
    return Math.max(0, old) * oldColour + young * BLUE[k] + clumps * clumpColour + nurseries * PINK[k];
  }) as RGB;

  // Dust gathers on the inner edge of each arm, and frays into threads between them.
  const lane = Math.pow(0.5 + 0.5 * Math.cos(2 * along + bend + 1.15), 4);
  const threads = ridges(c * 2.1 + 3, s * 2.1, lr * 7.5, 5);
  const wisps = ridges(x * 7, y * 7, 3.3, 5);
  const body = smooth(0.045, 0.16, r) * smooth(0.95, 0.55, r);
  const dust = body * (lane * (0.35 + 1.0 * threads) + Math.pow(threads, 2.2) * 0.62 + Math.pow(wisps, 3) * 0.42 * (0.3 + wave));
  return { light, dust: clamp(dust) };
}

async function buildDisc() {
  const light = Buffer.alloc(DISC * DISC * 3);
  const dust = Buffer.alloc(DISC * DISC);
  for (let j = 0; j < DISC; j++) {
    for (let i = 0; i < DISC; i++) {
      const d = disc(((i + 0.5) / DISC) * 2 - 1, 1 - ((j + 0.5) / DISC) * 2);
      const o = j * DISC + i;
      // Stored as square roots, so the faint outskirts keep enough steps; the shader squares them.
      for (let k = 0; k < 3; k++) light[o * 3 + k] = Math.round(255 * Math.sqrt(clamp(d.light[k] / 1.4)));
      dust[o] = Math.round(255 * d.dust);
    }
  }
  const raw = { width: DISC, height: DISC };
  await sharp(light, { raw: { ...raw, channels: 3 } }).webp({ quality: 82, smartSubsample: true }).toFile(path.join(OUT, "galaxy-light.webp"));
  await sharp(dust, { raw: { ...raw, channels: 1 } }).webp({ quality: 74 }).toFile(path.join(OUT, "galaxy-dust.webp"));
}

// ---- The sky: near-black with a breath of blue, and stars in the colours of real ones.
async function buildSky() {
  const W = 2560, H = 1600;
  const base: RGB = [3, 6, 12]; // --background
  const sky = new Float32Array(W * H * 3);
  const rnd = random(5);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const band = Math.exp(-Math.pow((x / W - 0.62 + (y / H - 0.5) * 0.7) * 2.6, 2));
      const cloud = band * smooth(-0.15, 0.5, fbm((x / H) * 2.2, (y / H) * 2.2, 0.4, 6));
      const o = (y * W + x) * 3;
      const grain = rnd() - 0.5; // hides the steps between such dark colours
      sky[o] = base[0] + cloud * 7 + grain;
      sky[o + 1] = base[1] + cloud * 10 + grain;
      sky[o + 2] = base[2] + cloud * 18 + grain;
    }
  }
  const star = (x: number, y: number, radius: number, power: number, tint: RGB) => {
    const reach = Math.ceil(radius * 3.2);
    for (let j = -reach; j <= reach; j++) {
      for (let i = -reach; i <= reach; i++) {
        const px = Math.floor(x) + i, py = Math.floor(y) + j;
        if (px < 0 || py < 0 || px >= W || py >= H) continue;
        const d2 = (px + 0.5 - x) ** 2 + (py + 0.5 - y) ** 2;
        const v = power * Math.exp(-d2 / (radius * radius));
        for (let k = 0; k < 3; k++) sky[(py * W + px) * 3 + k] += 255 * v * tint[k];
      }
    }
  };
  const tints: RGB[] = [[1, 0.74, 0.46], [1, 0.88, 0.72], [1, 1, 1], [0.8, 0.89, 1], [0.6, 0.78, 1]];
  for (let i = 0; i < 9500; i++) {
    const power = Math.pow(rnd(), 5);
    const tint = tints[Math.floor(rnd() * tints.length)];
    const x = rnd() * W, y = rnd() * H;
    star(x, y, 0.62 + power * 0.75, 0.16 + power * 0.95, tint);
    if (power > 0.8) star(x, y, 5 + power * 4, 0.07, tint); // a soft halo on the brightest
  }
  const out = Buffer.alloc(W * H * 3);
  for (let i = 0; i < out.length; i++) out[i] = clamp(Math.round(sky[i]), 0, 255);
  await sharp(out, { raw: { width: W, height: H, channels: 3 } }).webp({ quality: 80, smartSubsample: true }).toFile(path.join(OUT, "sky.webp"));
}

async function main() {
  mkdirSync(OUT, { recursive: true });
  await Promise.all([buildDisc(), buildSky()]);
  console.log(`Wrote galaxy-light.webp, galaxy-dust.webp and sky.webp to ${OUT}`);
}

main();
