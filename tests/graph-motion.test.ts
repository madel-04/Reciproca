import { describe, expect, it } from "vitest";
import { matchRadius, matchScale, polar } from "@/lib/graph-layout";
import { FADE_MS, FLY_MS, GROUP_GAP_MS, SLIDE_MS, flightAt, flightsEnd, planFlights, scaleAt, slideScale, type Flyer } from "@/lib/graph-motion";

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

  it("is over once the last link has faded in", () => {
    expect(flightsEnd(flights)).toBe(1000 + 2 * GROUP_GAP_MS + FLY_MS + FADE_MS);
    expect(flightsEnd(none)).toBe(0);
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

describe("a new scale", () => {
  const before = matchScale([1, 0.6]);
  const after = matchScale([1, 0.6, 0.2]);

  it("is there at once the first time, and stays put while nothing changes", () => {
    const first = slideScale(null, before, 1000);
    expect(scaleAt(first, 1000)).toEqual(before);
    expect(slideScale(first, matchScale([1, 0.6]), 2000)).toBe(first);
  });

  it("moves the rings exactly as it moves the people on them", () => {
    const person = (scale: typeof before) => [at("a", "other", 1, 3, matchRadius(0.6, scale))];
    const flights = planFlights(planFlights(none, person(before), 0), person(after), 10_000);
    const slide = slideScale(slideScale(null, before, 0), after, 10_000);
    for (const t of [0, 100, 300, SLIDE_MS]) {
      const { x, y } = flightAt(flights.get("a")!, 10_000 + t);
      expect(Math.hypot(x, y)).toBeCloseTo(matchRadius(0.6, scaleAt(slide, 10_000 + t)));
    }
    expect(scaleAt(slide, 10_000 + SLIDE_MS)).toEqual(after);
  });

  it("carries on from where it is when it changes halfway", () => {
    const slide = slideScale(slideScale(null, before, 0), after, 10_000);
    const halfway = scaleAt(slide, 10_200);
    expect(scaleAt(slideScale(slide, before, 10_200), 10_200)).toEqual(halfway);
  });
});
