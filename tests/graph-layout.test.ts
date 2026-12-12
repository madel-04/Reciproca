import { describe, expect, it } from "vitest";
import {
  CONTACT_RADIUS,
  MATCH_RADIUS_MAX,
  MATCH_RADIUS_MIN,
  UNSCORED_RADIUS,
  matchPercent,
  matchRadius,
  placeLabels,
  planetBox,
  polar,
  touch,
  type ToLabel,
} from "@/lib/graph-layout";
import { matchStrengths, type Candidate } from "@/lib/match";

describe("matchRadius", () => {
  it("puts a 100% match closest and a 0% match farthest", () => {
    expect(matchRadius(1)).toBe(MATCH_RADIUS_MIN);
    expect(matchRadius(0)).toBe(MATCH_RADIUS_MAX);
  });

  it("is linear in the match %", () => {
    const span = MATCH_RADIUS_MAX - MATCH_RADIUS_MIN;
    expect(matchRadius(0.5)).toBeCloseTo(MATCH_RADIUS_MIN + span / 2);
    expect(matchRadius(0.75) - matchRadius(1)).toBeCloseTo(matchRadius(0.5) - matchRadius(0.75));
  });

  it("orders nodes strictly: a stronger match is always closer", () => {
    const scores = [0, 0.1, 0.33, 0.5, 0.82, 0.99, 1];
    const radii = scores.map(matchRadius);
    for (let i = 1; i < radii.length; i++) expect(radii[i]).toBeLessThan(radii[i - 1]);
  });

  it("clamps out-of-range scores and keeps matches outside the contacts ring", () => {
    expect(matchRadius(1.4)).toBe(MATCH_RADIUS_MIN);
    expect(matchRadius(-0.2)).toBe(MATCH_RADIUS_MAX);
    expect(MATCH_RADIUS_MIN).toBeGreaterThan(CONTACT_RADIUS);
  });

  it("parks unscored profiles beyond the 0% ring", () => {
    expect(matchRadius(null)).toBe(UNSCORED_RADIUS);
    expect(matchRadius(undefined)).toBe(UNSCORED_RADIUS);
    expect(matchRadius(Number.NaN)).toBe(UNSCORED_RADIUS);
    expect(UNSCORED_RADIUS).toBe(MATCH_RADIUS_MAX); // on the galaxy's outer edge, not beyond it
  });
});

describe("matchPercent", () => {
  it("formats and clamps", () => {
    expect(matchPercent(0.824)).toBe("82%");
    expect(matchPercent(1)).toBe("100%");
    expect(matchPercent(2)).toBe("100%");
    expect(matchPercent(null)).toBeNull();
  });
});

describe("polar", () => {
  it("places the node at exactly the requested distance from the centre", () => {
    for (const [i, n, r] of [[0, 5, 200], [3, 7, 321.5], [1, 1, 170]] as const) {
      const { fx, fy } = polar(i, n, r);
      expect(Math.hypot(fx, fy)).toBeCloseTo(r);
    }
  });
});

describe("matchStrengths", () => {
  const cand = (id: string, score: number) => ({ profile: { id }, score, reasons: [] }) as unknown as Candidate;

  it("scores relative to the strongest candidate in the pool", () => {
    const s = matchStrengths([cand("A", 2), cand("B", 1.5), cand("C", 0.5)]);
    expect(s.get("A")).toBe(1);
    expect(s.get("B")).toBe(0.75);
    expect(s.get("C")).toBe(0.25);
  });

  it("handles an empty or all-zero pool", () => {
    expect(matchStrengths([]).size).toBe(0);
    expect(matchStrengths([cand("A", 0)]).get("A")).toBe(0);
  });
});

describe("placeLabels", () => {
  const panel = { l: -200, r: 200, t: -100, b: 100 };
  const node = (id: string, x: number, y: number, rank = 1): ToLabel => ({ id, x, y, r: 10, w: 60, h: 30, rank });

  it("puts a label below its planet when there is room", () => {
    expect(placeLabels([node("a", 0, 0)], panel).get("a")?.side).toBe("below");
  });

  it("moves a label to the side when there is a planet or the panel's edge below", () => {
    expect(placeLabels([node("a", 50, 0), node("b", 50, 30)], panel).get("a")?.side).toBe("right");
    expect(placeLabels([node("a", -50, 80)], panel).get("a")?.side).toBe("left");
  });

  it("never lets labels touch each other, a planet or the edge", () => {
    const crowd = Array.from({ length: 14 }, (_, i) => {
      const { fx, fy } = polar(i, 14, 75);
      return node(`n${i}`, fx, fy, i);
    });
    const placed = [...placeLabels(crowd, panel).entries()];
    expect(placed.length).toBeGreaterThan(5);
    for (const [id, { box }] of placed) {
      expect(box.l >= panel.l && box.r <= panel.r && box.t >= panel.t && box.b <= panel.b).toBe(true);
      expect(placed.some(([other, o]) => other !== id && touch(box, o.box))).toBe(false);
      expect(crowd.some((n) => n.id !== id && touch(box, planetBox(n)))).toBe(false);
    }
  });

  it("always labels whoever is in focus, without moving the others", () => {
    const crowd = Array.from({ length: 12 }, (_, i) => node(`n${i}`, i * 14 - 80, 0, 12 - i));
    const before = placeLabels(crowd, panel);
    const hidden = crowd.find((n) => !before.has(n.id))!;
    const after = placeLabels(crowd, panel, [hidden.id]);
    expect(after.has(hidden.id)).toBe(true);
    for (const [id, label] of after) if (id !== hidden.id) expect(label).toEqual(before.get(id));
  });
});
