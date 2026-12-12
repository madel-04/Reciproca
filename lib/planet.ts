// Draws a small lit planet. Used by the Universe graph (lit from "You" at the centre) and
// by <Planet> in lists, so a person looks the same everywhere.

const SIZE = 128; // sprite is SIZE×SIZE; the globe fills FILL of it, the rest is for rings
const FILL = 0.6;
const cache = new Map<string, HTMLCanvasElement>();

/** Sprite pixels per globe radius, for callers that scale it to a radius. */
export const PLANET_SCALE = 2 / FILL;

const hashOf = (id: string) => [...id].reduce((h, c) => (Math.imul(h, 31) + c.charCodeAt(0)) >>> 0, 7);

function makeNoise(seed: number) {
  const rnd = (x: number, y: number) => {
    let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ seed;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
  };
  const value = (x: number, y: number) => {
    const xi = Math.floor(x), yi = Math.floor(y);
    const fx = x - xi, fy = y - yi;
    const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
    const top = rnd(xi, yi) * (1 - u) + rnd(xi + 1, yi) * u;
    const bottom = rnd(xi, yi + 1) * (1 - u) + rnd(xi + 1, yi + 1) * u;
    return top * (1 - v) + bottom * v;
  };
  return (x: number, y: number) => value(x, y) * 0.55 + value(x * 2.1, y * 2.1) * 0.3 + value(x * 4.3, y * 4.3) * 0.15;
}

/** A globe lit from the left (-x). Rotate it to point the light elsewhere. */
export function planetSprite(id: string, hex: string, ringed = false): HTMLCanvasElement {
  const key = `${id}|${hex}|${ringed}`;
  const hit = cache.get(key);
  if (hit) return hit;

  const seed = hashOf(id);
  const noise = makeNoise(seed);
  const banded = ringed || seed % 5 < 2; // gas giants have stripes, the rest have terrain
  const tilt = ((seed % 100) / 100 - 0.5) * 1.4;
  const rgb = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = SIZE;
  const ctx = canvas.getContext("2d")!;
  const img = ctx.createImageData(SIZE, SIZE);
  const R = (SIZE * FILL) / 2;
  for (let py = 0; py < SIZE; py++) {
    for (let px = 0; px < SIZE; px++) {
      const x = (px + 0.5 - SIZE / 2) / R;
      const y = (py + 0.5 - SIZE / 2) / R;
      const d = Math.hypot(x, y);
      const cover = Math.min(1, Math.max(0, (1 - d) * R + 0.5)); // soft edge, one pixel wide
      if (!cover) continue;
      const z = Math.sqrt(Math.max(0, 1 - d * d));
      const u = x * Math.cos(tilt) + y * Math.sin(tilt);
      const v = y * Math.cos(tilt) - x * Math.sin(tilt);
      const surface = banded
        ? noise(v * 5.5 + noise(u * 1.6, v * 4) * 0.9, 3)
        : noise(u * 2.4 + 9 + z, v * 2.4 + 5);
      const light = Math.max(0, x * -0.62 + y * -0.1 + z * 0.78);
      const shade = 0.1 + 1.12 * Math.pow(light, 0.8);
      const rim = Math.pow(1 - z, 3) * light * 0.9; // thin bright atmosphere on the lit side
      const tone = 0.55 + surface * 0.85;
      const i = (py * SIZE + px) * 4;
      for (let k = 0; k < 3; k++) {
        const pale = surface > 0.56 ? (surface - 0.56) * 1.5 : 0;
        const c = (rgb[k] * tone + (255 - rgb[k]) * pale) * shade + 255 * rim * 0.6;
        img.data[i + k] = Math.min(255, c);
      }
      img.data[i + 3] = cover * 255;
    }
  }
  ctx.putImageData(img, 0, 0);

  if (ringed) {
    const ring = (from: number, to: number) => {
      ctx.save();
      ctx.translate(SIZE / 2, SIZE / 2);
      ctx.rotate(-0.42);
      for (const [r, w, a] of [[1.36, 0.1, 0.75], [1.52, 0.07, 0.45]]) {
        ctx.beginPath();
        ctx.ellipse(0, 0, R * r, R * r * 0.3, 0, from, to);
        ctx.lineWidth = R * w;
        ctx.strokeStyle = `rgba(${rgb.map((c) => Math.round(c + (255 - c) * 0.45)).join(",")},${a})`;
        ctx.stroke();
      }
      ctx.restore();
    };
    ctx.globalCompositeOperation = "destination-over";
    ring(Math.PI, 2 * Math.PI); // far half, behind the globe
    ctx.globalCompositeOperation = "source-over";
    ring(0, Math.PI);
  }
  cache.set(key, canvas);
  return canvas;
}

const fitted = new Map<string, HTMLCanvasElement>();

/**
 * The same planet, already scaled to a globe of this radius in real screen pixels. For drawing
 * on every frame: scaling the sprite well each time took the Universe graph from 60 fps to 30.
 */
export function planetSpriteAt(id: string, hex: string, ringed: boolean, radius: number): HTMLCanvasElement {
  const size = Math.max(1, Math.round(radius * PLANET_SCALE));
  const key = `${id}|${hex}|${ringed}|${size}`;
  const hit = fitted.get(key);
  if (hit) return hit;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(planetSprite(id, hex, ringed), 0, 0, size, size);
  fitted.set(key, canvas);
  return canvas;
}
