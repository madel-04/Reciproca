import { describe, expect, it } from "vitest";
import { castStars, NUMBERS, peopleTheOrbits, SIZE_AT, starAt, type Part } from "@/lib/crowd";
import { LENSES } from "@/lib/types";

const { people, stars } = peopleTheOrbits();
const DISC = 400;

describe("the stars of the galaxy", () => {
  it("are people in it, and enough to turn into everyone on the graph", () => {
    expect(stars.length).toBeGreaterThan(30);
    for (const star of stars) {
      const row = [...people.slice(star.person * NUMBERS, (star.person + 1) * NUMBERS)];
      expect(row[0]).toBeCloseTo(star.r);
      expect(row[1]).toBeCloseTo(star.angle);
      expect(row[SIZE_AT]).toBeGreaterThan(2.9);
    }
  });

  it("turn counterclockwise on their orbit, as on screen", () => {
    const star = { ...stars[0], r: 0.5, angle: 0, pace: 0.1 };
    expect(starAt(star, 0, DISC)).toEqual({ x: 200, y: -0 });
    expect(starAt(star, 1, DISC).y).toBeLessThan(0); // up
    expect(Math.hypot(starAt(star, 7, DISC).x, starAt(star, 7, DISC).y)).toBeCloseTo(200);
  });
});

describe("castStars", () => {
  const parts: Part[] = Array.from({ length: 24 }, (_, i) => ({
    id: `p${i}`,
    home: { x: Math.cos(i) * 250, y: Math.sin(i) * 250 },
    color: LENSES[i % LENSES.length].color,
  }));

  it("gives everyone their own star, where it is at that moment", () => {
    const cast = castStars(new Map(), parts, stars, 12, DISC);
    expect(cast.size).toBe(parts.length);
    expect(new Set([...cast.values()].map((c) => c.star.person)).size).toBe(parts.length);
    for (const { star, from } of cast.values()) expect(from).toEqual(starAt(star, 12, DISC));
  });

  it("prefers a star of their own colour over a slightly nearer one", () => {
    const near = { ...stars[0], person: 1, r: 0.5, angle: 0, color: "#000000" };
    const own = { ...near, person: 2, r: 0.6, color: "#ffffff" };
    expect(castStars(new Map(), [{ id: "a", home: { x: 200, y: 0 }, color: "#ffffff" }], [near, own], 0, DISC).get("a")!.star).toBe(own);
  });

  it("leaves whoever has a star with it when more people come", () => {
    const first = castStars(new Map(), parts.slice(0, 5), stars, 3, DISC);
    const all = castStars(first, parts, stars, 9, DISC);
    for (const [id, star] of first) expect(all.get(id)).toBe(star);
    expect(new Set([...all.values()].map((c) => c.star.person)).size).toBe(parts.length);
  });

  it("does without when there are more people than stars", () => {
    expect(castStars(new Map(), parts, stars.slice(0, 3), 0, DISC).size).toBe(3);
  });
});
