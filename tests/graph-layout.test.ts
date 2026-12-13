import { describe, expect, it } from "vitest";
import {
  bendAround,
  routeLength,
  routeThrough,
  stretch,
  CARD_GAP,
  CONTACT_RADIUS,
  MATCH_RADIUS_MAX,
  MATCH_RADIUS_MIN,
  UNSCORED_RADIUS,
  fitView,
  guideLabels,
  placeGuideLabel,
  matchPercent,
  matchRadius,
  placeCard,
  placeLabels,
  planetBox,
  polar,
  touch,
  type Box,
  type ToLabel,
} from "@/lib/graph-layout";
import { matchStrengths, type Candidate } from "@/lib/match";

describe("ring labels", () => {
  it("names every ring when there is room, and fewer the tighter it gets", () => {
    expect(guideLabels(1)).toEqual([100, 90, 80, 70, 60, 50, 25]);
    expect(guideLabels(0.6)).toEqual([100, 80, 60, 25]);
    expect(guideLabels(0.3)).toEqual([100, 50]);
  });

  it("slides along the ring past a name, and gives up when there is no room", () => {
    const free = placeGuideLabel(200, 0, [])!;
    expect([free.x, free.y]).toEqual([200, 0]);
    const name: Box = { l: 170, r: 230, t: -20, b: 20 };
    const moved = placeGuideLabel(200, 0, [name])!;
    expect(touch(moved.box, name)).toBe(false);
    expect(Math.hypot(moved.x, moved.y)).toBeCloseTo(200);
    expect(placeGuideLabel(200, 0, [{ l: -500, r: 500, t: -500, b: 500 }])).toBeNull();
  });
});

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

  it("stays on its side while the planet moves, for as long as it fits", () => {
    expect(placeCard(at(640, 180), card, area, [], "right").side).toBe("right");
    expect(placeCard(at(1100, 180), card, area, [], "right").side).toBe("below");
  });
});

describe("lines between people", () => {
  const you = { x: 0, y: 0 };
  const contact = { x: 0, y: -110 };

  it("go through every stop, and measure how far along each point is", () => {
    const match = { x: 200, y: 50 };
    const route = routeThrough([you, contact, match], [0.1, 0.2]);
    expect(route[0]).toEqual({ ...you, at: 0 });
    expect(route.some((p) => Math.hypot(p.x - contact.x, p.y - contact.y) < 0.001)).toBe(true);
    expect(route.at(-1)!.x).toBeCloseTo(match.x);
    expect(route.at(-1)!.y).toBeCloseTo(match.y);
    expect(routeLength(route)).toBeGreaterThan(110 + Math.hypot(200, 160));
    expect(routeLength(routeThrough([you, contact], [0]))).toBeCloseTo(110);
  });

  it("bend around you, more the farther around they go", () => {
    for (const angle of [-3, -1.5, -0.4, 0.4, 1.5, 3]) {
      const match = { x: Math.cos(angle - Math.PI / 2) * 250, y: Math.sin(angle - Math.PI / 2) * 250 };
      const route = routeThrough([contact, match], [bendAround(contact, match)]);
      const middle = route[Math.floor(route.length / 2)];
      const straight = { x: (contact.x + match.x) / 2, y: (contact.y + match.y) / 2 };
      expect(Math.hypot(middle.x, middle.y)).toBeGreaterThan(Math.hypot(straight.x, straight.y));
    }
    const bend = (angle: number) => bendAround({ x: 1, y: 0 }, { x: Math.cos(angle), y: Math.sin(angle) });
    expect(bend(2)).toBeGreaterThan(bend(0.5));
    expect(bend(-2)).toBeCloseTo(-bend(2));
  });

  it("can be cut anywhere", () => {
    const route = routeThrough([you, contact], [0]);
    const part = stretch(route, 20.5, 61);
    expect(part[0].y).toBeCloseTo(-20.5);
    expect(part.at(-1)!.y).toBeCloseTo(-61);
    expect(stretch(route, -50, 10)[0]).toEqual({ ...you, at: 0 });
    expect(stretch(route, 100, 500).at(-1)!.y).toBeCloseTo(-110);
    expect(stretch(route, 200, 300)).toEqual([]);
    expect(stretch(route, 0, 0)).toEqual([]);
  });
});
