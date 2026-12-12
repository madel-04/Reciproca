// Paints the open sky behind every screen: the page colour and a few quiet points of light.
//
//   npm run build-sky
//
// The result is committed, so only run it again after changing the look. The other picture
// in public/space, galaxy.webp, is a screenshot of the sky with the galaxy over it, as on
// the Goal screen at 1600x1000 with reduced motion on, and with the page and the shade
// under its text hidden. Retake it after changing lib/galaxy.ts. sharp comes with Next.
import path from "node:path";
import sharp from "sharp";

const W = 2560, H = 1600;
const POINTS = 90;
const BACKGROUND = "#03060C"; // --background in app/globals.css
const FOREGROUND = "#F4F8FF"; // --foreground

/** Always the same sky. */
function random(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

async function main() {
  const rnd = random(8);
  const points = Array.from({ length: POINTS }, () => {
    const opacity = 0.12 + 0.4 * rnd() ** 3;
    return `<circle cx="${(rnd() * W).toFixed(1)}" cy="${(rnd() * H).toFixed(1)}" r="${(1.1 + rnd() * 1.1).toFixed(2)}" opacity="${opacity.toFixed(2)}"/>`;
  });
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><rect width="100%" height="100%" fill="${BACKGROUND}"/><g fill="${FOREGROUND}">${points.join("")}</g></svg>`;
  const file = path.join(process.cwd(), "public", "space", "sky.webp");
  const { size } = await sharp(Buffer.from(svg)).webp({ lossless: true }).toFile(file);
  console.log(`Wrote ${file} (${Math.round(size / 1024)} KB)`);
}

main();
