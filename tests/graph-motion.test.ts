import { describe, expect, it } from "vitest";
import { polar } from "@/lib/graph-layout";
import {
  BREATH_MS,
  DRAW_MS,
  FADE_MS,
  FLOW_GAP_MS,
  FLOW_SPEED,
  FLY_MS,
  GROUP_GAP_MS,
  SLIDE_MS,
  breathAt,
  drawnAt,
  flightAt,
  flowAt,
  planFlights,
  type Flyer,
} from "@/lib/graph-motion";

const at = (id: string, group: string, i: number, n: number, radius = 200): Flyer => {
  const { fx, fy } = polar(i, n, radius);
  return { id, group, home: { x: fx, y: fy } };
};
const none = new Map();
const contact = at("c", "contact", 0, 1, 110);

describe("flying in", () => {
  const flyers = [contact, at("a1", "other", 0, 3), at("a2", "other", 1, 3), at("b1", "been", 2, 3)];
  const flights = planFlights(none, flyers, 1000);

  it("sends contacts first, then the matches lens by lens", () => {
    expect(flyers.map((f) => flights.get(f.id)!.start)).toEqual([1000, 1000 + GROUP_GAP_MS, 1000 + GROUP_GAP_MS, 1000 + 2 * GROUP_GAP_MS]);
  });

  it("goes from the centre to the person's place, then fades in their link", () => {
    const f = flights.get("c")!;
    expect(flightAt(f, 1000)).toMatchObject({ out: 0, landed: 0 });
    expect(Math.hypot(flightAt(f, 1000).x, flightAt(f, 1000).y)).toBe(0);
    const landing = flightAt(f, 1000 + FLY_MS);
    expect(landing).toMatchObject({ out: 1, landed: 0 });
    expect(landing.x).toBeCloseTo(contact.home.x);
    expect(landing.y).toBeCloseTo(contact.home.y);
    expect(flightAt(f, 1000 + FLY_MS + FADE_MS).landed).toBe(1);
  });

  it("comes from a star and goes around you, the short way", () => {
    const [f] = [planFlights(none, [{ ...contact, star: { x: 300, y: 1 } }], 0).get("c")!]; // the star is to the right, their place above
    expect(flightAt(f, 0).x).toBeCloseTo(300);
    expect(flightAt(f, 0).y).toBeCloseTo(1);
    const halfway = flightAt(f, FLY_MS / 2);
    expect(halfway.out).toBeCloseTo(0.5);
    expect(Math.hypot(halfway.x, halfway.y)).toBeCloseTo((300 + 110) / 2, 1);
    expect(halfway.x).toBeGreaterThan(0);
    expect(halfway.y).toBeLessThan(0);
    expect(flightAt(f, FLY_MS).x).toBeCloseTo(contact.home.x);
    expect(flightAt(f, FLY_MS).y).toBeCloseTo(contact.home.y);
  });
});

describe("a lens that arrives later", () => {
  const first = [contact, at("a", "other", 0, 2), at("w", "wildcard", 1, 2)];
  const all = [contact, at("a", "other", 0, 3), at("b", "been", 1, 3), at("w", "wildcard", 2, 3)];

  it("goes ahead of whoever is still waiting behind it", () => {
    const now = GROUP_GAP_MS + 10; // "a" has set off, the wildcard hasn't
    const flights = planFlights(planFlights(none, first, 0), all, now);
    expect(flights.get("a")!.start).toBe(GROUP_GAP_MS);
    expect(flights.get("b")!.start).toBe(2 * GROUP_GAP_MS);
    expect(flights.get("w")!.start).toBe(3 * GROUP_GAP_MS);
  });

  it("only flies its own people in; the others slide from where they are", () => {
    const now = 60_000;
    const before = planFlights(none, first, 0);
    const flights = planFlights(before, all, now);
    expect(flights.get("b")!.start).toBe(now);
    expect(flights.get("c")).toBe(before.get("c")); // same place: nothing to do
    const w = flights.get("w")!;
    const was = flightAt(before.get("w")!, now);
    const is = flightAt(w, now);
    expect(is.x).toBeCloseTo(was.x);
    expect(is.y).toBeCloseTo(was.y);
    for (const t of [0, 0.3, 0.7, 1]) {
      const p = flightAt(w, now + t * SLIDE_MS);
      expect(Math.hypot(p.x, p.y)).toBeCloseTo(200); // around the orbit, never through the centre
      expect(p).toMatchObject({ out: 1, landed: 1 });
    }
    expect(flightAt(w, now + SLIDE_MS).x).toBeCloseTo(all[3].home.x);
  });

  it("flies in again after being switched off and on", () => {
    const off = planFlights(planFlights(none, all, 0), first, 10_000);
    expect(off.has("b")).toBe(false);
    expect(planFlights(off, all, 20_000).get("b")!.start).toBe(20_000);
  });

  it("takes the short way around", () => {
    const deg = (d: number): Flyer => ({ id: "x", group: "g", home: { x: Math.cos((d * Math.PI) / 180) * 100, y: Math.sin((d * Math.PI) / 180) * 100 } });
    const { from, to } = planFlights(planFlights(none, [deg(170)], 0), [deg(-170)], 10_000).get("x")!;
    expect(to.angle - from.angle).toBeCloseTo((20 * Math.PI) / 180);
  });
});

describe("lines", () => {
  const flights = planFlights(none, [contact, at("a", "other", 0, 2), at("b", "been", 1, 2)], 0);
  const [c, a, b] = ["c", "a", "b"].map((id) => flights.get(id)!);

  it("are drawn from you to your contact, and only then on to the match", () => {
    expect(drawnAt(c, FLY_MS)).toBe(0);
    expect(drawnAt(c, FLY_MS + DRAW_MS / 2)).toBeCloseTo(0.5);
    expect(drawnAt(c, FLY_MS + DRAW_MS)).toBe(1);
    // "a" has landed by then, but the line hasn't got to the contact yet.
    expect(a.start + FLY_MS).toBeLessThan(FLY_MS + DRAW_MS);
    expect(drawnAt(a, FLY_MS + DRAW_MS, c)).toBe(0);
    expect(drawnAt(a, FLY_MS + 2 * DRAW_MS, c)).toBe(1);
  });

  it("wait for the match to land", () => {
    const late = { ...b, start: 5000 }; // the light has long been waiting at the contact
    expect(drawnAt(late, 5000 + FLY_MS, c)).toBe(0);
    expect(drawnAt(late, 5000 + FLY_MS + DRAW_MS, c)).toBe(1);
  });

  it("carry light only once they are finished, and then always", () => {
    const length = 300;
    const done = FLY_MS + 2 * DRAW_MS;
    expect(flowAt(length, a, done - 1, c)).toEqual([]);
    expect(flowAt(length, a, done, c)).toEqual([0]);
    for (let t = 0; t < 10_000; t += 130) {
      const lights = flowAt(length, a, done + t, c);
      expect(lights.length).toBeGreaterThan(0);
      for (const at of lights) expect(at >= 0 && at < length).toBe(true);
    }
    const [first, second] = flowAt(length, a, done + FLOW_GAP_MS + 100, c);
    expect(first).toBeCloseTo(100 * FLOW_SPEED);
    expect(second).toBeCloseTo((FLOW_GAP_MS + 100) * FLOW_SPEED);
  });

  it("are finished and still for anyone who asks for less motion", () => {
    expect(drawnAt(a, Infinity, c)).toBe(1);
    expect(flowAt(300, a, Infinity, c)).toEqual([]);
  });

  it("breathe in and out when nobody leads there", () => {
    expect(breathAt(0, 0)).toBeCloseTo(0);
    expect(breathAt(BREATH_MS / 2, 0)).toBeCloseTo(1);
    expect(breathAt(BREATH_MS, 0)).toBeCloseTo(0);
  });
});
