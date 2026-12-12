import { describe, expect, it } from "vitest";
import {
  CONTACT_RADIUS,
  MATCH_RADIUS_MAX,
  MATCH_RADIUS_MIN,
  UNSCORED_RADIUS,
  matchPercent,
  matchRadius,
  polar,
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
