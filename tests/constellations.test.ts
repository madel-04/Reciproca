import { describe, expect, it } from "vitest";
import { constellationsFor, isClear, looseStarsFor, SHAPES } from "@/lib/constellations";

describe("constellations", () => {
  it("only join stars they have, and every star is joined", () => {
    for (const { stars, lines } of SHAPES) {
      for (const [a, b] of lines) expect(stars[a] && stars[b] && a !== b).toBeTruthy();
      expect(new Set(lines.flat()).size).toBe(stars.length);
    }
  });

  for (const [w, h] of [[1440, 720], [1920, 980], [1024, 500], [700, 700], [390, 760]]) {
    it(`fill a ${w}×${h} panel without leaving it or running into each other`, () => {
      const all = constellationsFor({ l: 0, r: w, t: 80, b: 80 + h });
      expect(all).toHaveLength(SHAPES.length);
      for (const c of all) {
        for (const s of c.stars) expect(s.x > 0 && s.x < w && s.y > 80 && s.y < 80 + h).toBe(true);
        for (const o of all) if (o !== c) expect(Math.hypot(o.x - c.x, o.y - c.y)).toBeGreaterThan((o.r + c.r) * 0.75);
      }
    });
  }

  it("are none while the panel has no size", () => {
    expect(constellationsFor({ l: 0, r: 0, t: 0, b: 0 })).toEqual([]);
  });

  it("light up as the graph gets smaller, and never behind it or an overlay", () => {
    const panel = { l: 0, r: 1440, t: 80, b: 810 };
    const all = constellationsFor(panel);
    const lit = (r: number) => all.filter((c) => isClear(c, { x: 720, y: 440, r }, [])).length;
    expect(lit(2000)).toBe(0);
    expect(lit(400)).toBeGreaterThan(0);
    expect(lit(200)).toBeGreaterThan(lit(400));
    expect(lit(60)).toBeGreaterThan(lit(200));
    expect(all.some((c) => isClear(c, { x: 720, y: 440, r: 60 }, [panel]))).toBe(false);
  });
});

describe("loose stars", () => {
  const panel = { l: 0, r: 1440, t: 0, b: 810 };

  it("cover the whole panel without leaving holes", () => {
    const stars = looseStarsFor(panel);
    expect(stars.length).toBeGreaterThan(250);
    for (const s of stars) expect(s.x >= 0 && s.x <= 1440 && s.y >= 0 && s.y <= 810 && s.r > 0 && s.alpha <= 1).toBe(true);
    for (let x = 0; x < 1440; x += 240) {
      for (let y = 0; y < 810; y += 202.5) {
        expect(stars.some((s) => s.x >= x && s.x < x + 240 && s.y >= y && s.y < y + 202.5)).toBe(true);
      }
    }
  });

  it("are always the same, and none while the panel has no size", () => {
    expect(looseStarsFor(panel)).toEqual(looseStarsFor(panel));
    expect(looseStarsFor({ l: 0, r: 0, t: 0, b: 0 })).toEqual([]);
  });
});
