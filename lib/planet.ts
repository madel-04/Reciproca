// Draws a person's planet: a smooth globe in their colour, lit from one side. Used by the
// Universe graph (lit from "You" at the centre) and by <Planet> in lists, so it looks the
// same everywhere. Colour is the only thing that changes, because it's what has a meaning.

const SIZE = 128; // sprite is SIZE×SIZE; the globe fills FILL of it, the rest is for rings
const FILL = 0.6;
const cache = new Map<string, HTMLCanvasElement>();

/** Sprite pixels per globe radius, for callers that scale it to a radius. */
export const PLANET_SCALE = 2 / FILL;

const WHITE = "#F4F8FF"; // --foreground in app/globals.css
const SPACE = "#03060C"; // --background

const parse = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
/** Part of the way from one colour to another. */
function blend(hex: string, towards: string, t: number, alpha = 1) {
  const to = parse(towards);
  return `rgba(${parse(hex).map((c, i) => Math.round(c + (to[i] - c) * t)).join(",")},${alpha})`;
}

/** A globe lit from the left (-x). Rotate it to point the light elsewhere. */
export function planetSprite(hex: string, ringed = false): HTMLCanvasElement {
  const key = `${hex}|${ringed}`;
  const hit = cache.get(key);
  if (hit) return hit;

  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = SIZE;
  const ctx = canvas.getContext("2d")!;
  ctx.translate(SIZE / 2, SIZE / 2);
  const R = (SIZE * FILL) / 2;

  const ring = (from: number, to: number) => {
    ctx.save();
    ctx.rotate(-0.42);
    ctx.beginPath();
    ctx.ellipse(0, 0, R * 1.45, R * 0.42, 0, from, to);
    ctx.lineWidth = R * 0.12;
    ctx.strokeStyle = blend(hex, WHITE, 0.4, 0.85);
    ctx.stroke();
    ctx.restore();
  };

  if (ringed) ring(Math.PI, 2 * Math.PI); // far half, behind the globe
  const light = ctx.createRadialGradient(-R * 0.55, 0, 0, -R * 0.55, 0, R * 1.65);
  light.addColorStop(0, blend(hex, WHITE, 0.42));
  light.addColorStop(0.42, hex);
  light.addColorStop(1, blend(hex, SPACE, 0.68));
  ctx.fillStyle = light;
  ctx.beginPath();
  ctx.arc(0, 0, R, 0, 2 * Math.PI);
  ctx.fill();
  if (ringed) ring(0, Math.PI);

  cache.set(key, canvas);
  return canvas;
}
