import { describe, expect, it } from "vitest";
import {
  CARD_GAP,
  CONTACT_RADIUS,
  GUIDE_PERCENTS,
  MATCH_RADIUS_MAX,
  MATCH_RADIUS_MIN,
  MIN_SPAN,
  UNSCORED_RADIUS,
  ZONES_END,
  closeness,
  fitView,
  matchPercent,
  matchRadius,
  matchScale,
  placeCard,
  placeLabels,
  planetBox,
  polar,
  touch,
  type Box,
  type ToLabel,
} from "@/lib/graph-layout";
import { matchStrengths, type Candidate } from "@/lib/match";

describe("matchScale", () => {
  const radii = (scores: (number | null)[]) => {
    const scale = matchScale(scores);
    return scores.map((s) => matchRadius(s, scale));
  };

  it("spreads people over the whole space, from the strongest to the weakest", () => {
    const [near, middle, far] = radii([1, 0.7, 0.4]);
    expect(near).toBeCloseTo(MATCH_RADIUS_MIN);
    expect(middle).toBeCloseTo((MATCH_RADIUS_MIN + MATCH_RADIUS_MAX) / 2);
    expect(far).toBeCloseTo(MATCH_RADIUS_MAX);
    const weaker = radii([0.8, 0.3]);
    expect(weaker[0]).toBeCloseTo(MATCH_RADIUS_MIN);
    expect(weaker[1]).toBeCloseTo(MATCH_RADIUS_MAX);
  });

  it("orders people strictly: a stronger match is always closer, whoever is on screen", () => {
    for (const scores of [[0, 0.1, 0.33, 0.5, 0.82, 0.99, 1], [0.4, 0.41, 0.43, 0.63, 0.77, 0.81, 1], [0.39, 0.4, 0.41], [0.98, 0.99, 1], [0, 0.01]]) {
      const r = radii(scores);
      for (let i = 1; i < r.length; i++) expect(r[i]).toBeLessThan(r[i - 1]);
    }
  });

  it("keeps everyone between the nearest and the farthest place", () => {
    for (const scores of [[1], [0], [0.45], [0.43, 0.4], [1, 0.95], [0.02, 0], [1.4, -0.2]])
      for (const r of radii(scores)) {
        expect(r).toBeGreaterThanOrEqual(MATCH_RADIUS_MIN - 1e-6);
        expect(r).toBeLessThanOrEqual(MATCH_RADIUS_MAX + 1e-6);
      }
    expect(MATCH_RADIUS_MIN).toBeGreaterThan(CONTACT_RADIUS);
  });

  it("doesn't blow up a small difference", () => {
    const [a, b] = radii([0.43, 0.4]);
    expect(b - a).toBeCloseTo((0.03 / MIN_SPAN) * (MATCH_RADIUS_MAX - MATCH_RADIUS_MIN));
    expect((a + b) / 2).toBeCloseTo((MATCH_RADIUS_MIN + MATCH_RADIUS_MAX) / 2); // neither near nor far
  });

  it("covers 0–100% while there is nobody with a score", () => {
    for (const scale of [matchScale([]), matchScale([null, undefined, Number.NaN])])
      expect(scale).toEqual({ at100: MATCH_RADIUS_MIN, at0: MATCH_RADIUS_MAX });
  });

  it("ignores people without a score, who stay outside the zones", () => {
    expect(matchScale([1, null, 0.4])).toEqual(matchScale([1, 0.4]));
    for (const none of [null, undefined, Number.NaN]) expect(matchRadius(none, matchScale([1, 0.4]))).toBe(UNSCORED_RADIUS);
    expect(UNSCORED_RADIUS).toBeGreaterThan(ZONES_END);
  });

  it("keeps the rings true: someone is inside a ring only if they are stronger than it says", () => {
    const scores = [1, 0.83, 0.73, 0.64, 0.53, 0.41];
    const scale = matchScale(scores);
    for (const p of GUIDE_PERCENTS)
      for (const s of scores) expect(matchRadius(s, scale) < matchRadius(p / 100, scale)).toBe(s > p / 100);
  });
});

describe("closeness", () => {
  it("goes from 1 for the nearest to 0 for the farthest", () => {
    expect(closeness(MATCH_RADIUS_MIN)).toBe(1);
    expect(closeness((MATCH_RADIUS_MIN + MATCH_RADIUS_MAX) / 2)).toBeCloseTo(0.5);
    expect(closeness(MATCH_RADIUS_MAX)).toBe(0);
    expect(closeness(UNSCORED_RADIUS)).toBe(0);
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

  it("keeps labels out from under whatever lies over the graph", () => {
    const below: Box = { l: -40, r: 40, t: 12, b: 60 };
    const label = placeLabels([node("a", 0, 0)], panel, [], [below]).get("a")!;
    expect(label.side).not.toBe("below");
    expect(touch(label.box, below)).toBe(false);
  });
});

describe("fitView", () => {
  const area: Box = { l: 0, r: 1280, t: 76, b: 720 };
  const room: Box = { l: 64, r: 64, t: 30, b: 64 };
  const ring = Array.from({ length: 11 }, (_, i) => {
    const { fx, fy } = polar(i, 11, 340);
    return { x: fx, y: fy, room };
  });
  const boxes = ({ k, x, y }: { k: number; x: number; y: number }) =>
    ring.map((p) => ({ l: x + p.x * k - 64, r: x + p.x * k + 64, t: y + p.y * k - 30, b: y + p.y * k + 64 }));

  it("shows everyone inside the area, with You in the middle from left to right", () => {
    const view = fitView(ring, { area, overlays: [] }, 2);
    expect(view.x).toBe(640);
    for (const b of boxes(view)) expect(b.l >= 0 && b.r <= 1280 && b.t >= 76 && b.b <= 720).toBe(true);
  });

  it("makes the graph smaller only when an overlay is in the way", () => {
    const free = fitView(ring, { area, overlays: [] }, 2);
    const corner: Box = { l: 24, r: 300, t: 610, b: 700 };
    expect(fitView(ring, { area, overlays: [corner] }, 2)).toEqual(free);
    const bar: Box = { l: 300, r: 1256, t: 88, b: 126 };
    const under = fitView(ring, { area, overlays: [corner, bar] }, 2);
    expect(under.k).toBeLessThan(free.k);
    for (const b of boxes(under)) expect(touch(b, bar) || touch(b, corner)).toBe(false);
  });

  it("goes no larger than asked, and still answers when nothing fits", () => {
    expect(fitView([], { area, overlays: [] }, 1.5).k).toBe(1.5);
    expect(fitView(ring, { area: { l: 0, r: 50, t: 0, b: 50 }, overlays: [] }, 1).k).toBeGreaterThan(0);
  });
});

describe("placeCard", () => {
  const area: Box = { l: 12, r: 1268, t: 134, b: 708 };
  const card = { w: 352, h: 400 };
  const at = (x: number, y: number) => ({ x, y, r: 19 });
  const boxOf = ({ x, y }: { x: number; y: number }): Box => ({ l: x, r: x + card.w, t: y, b: y + card.h });

  it("drops down from the planet when there is room", () => {
    expect(placeCard(at(640, 180), card, area)).toEqual({ side: "below", x: 640 - 176, y: 180 + 19 + CARD_GAP });
  });

  it("opens upwards near the bottom, and sideways in between", () => {
    expect(placeCard(at(640, 680), card, area).side).toBe("above");
    expect(placeCard(at(500, 420), card, area).side).toBe("left");
    expect(placeCard(at(860, 420), card, area).side).toBe("right");
    expect(placeCard(at(100, 420), card, area).side).toBe("right"); // no room outwards
  });

  it("is never cut off and never covers its planet, wherever that is", () => {
    for (let x = 0; x <= 1280; x += 20)
      for (let y = 76; y <= 720; y += 14) {
        const box = boxOf(placeCard(at(x, y), card, area));
        expect(box.l >= area.l && box.r <= area.r && box.t >= area.t && box.b <= area.b).toBe(true);
        expect(touch(box, planetBox(at(x, y)))).toBe(false);
      }
  });

  it("leaves the overlays uncovered when another side fits", () => {
    const doors: Box = { l: 24, r: 300, t: 400, b: 700 };
    expect(placeCard(at(440, 400), card, area).side).toBe("left");
    expect(placeCard(at(440, 400), card, area, [doors]).side).toBe("right");
  });

  it("leaves the distance from You uncovered, even over an overlay", () => {
    const overlay: Box = { l: 24, r: 300, t: 547, b: 700 };
    const you: Box = { l: 630, r: 650, t: 340, b: 360 };
    expect(placeCard(at(558, 654), card, area, [overlay]).side).toBe("above");
    expect(placeCard(at(558, 654), card, area, [overlay], undefined, [you]).side).toBe("left");
    const everywhere: Box = { l: 0, r: 1280, t: 76, b: 720 }; // can't be helped: back to the overlays
    expect(placeCard(at(440, 400), card, area, [{ l: 24, r: 300, t: 400, b: 700 }], undefined, [everywhere]).side).toBe("right");
  });

  it("stays on its side while the planet moves, for as long as it fits", () => {
    expect(placeCard(at(640, 180), card, area, [], "right").side).toBe("right");
    expect(placeCard(at(1100, 180), card, area, [], "right").side).toBe("below");
  });
});
