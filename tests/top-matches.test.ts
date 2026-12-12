import fs from "node:fs";
import { describe, expect, it } from "vitest";
import type { DemoBundle, Lens, Match } from "@/lib/types";
import { byStrength, topMatchIds, visibleMatches } from "@/lib/visible-matches";

const match = (id: string, score: number | null, f: Partial<Match> = {}): Match => ({
  id,
  name: id,
  role: "",
  city: "",
  area: "",
  lens: "other",
  why: "",
  warmPath: null,
  source: "dataset",
  score,
  ...f,
});
const path = (score: number): Match["warmPath"] => ({ hops: [], strength: "medium", score });
const ids = (matches: Match[]) => matches.map((m) => m.id);

describe("byStrength", () => {
  it("sorts by match %, with unscored people last", () => {
    expect(ids(byStrength([match("a", 0.6), match("w", null), match("zero", 0), match("b", 0.9)]))).toEqual(["b", "a", "zero", "w"]);
  });

  it("breaks ties with the warmer path, and never puts the path before the %", () => {
    const people = [match("none", 0.8), match("cool", 0.8, { warmPath: path(0.1) }), match("warm", 0.8, { warmPath: path(0.7) }), match("best", 0.81)];
    expect(ids(byStrength(people))).toEqual(["best", "warm", "cool", "none"]);
  });

  it("treats the same % on screen as a tie", () => {
    expect(ids(byStrength([match("a", 0.822), match("b", 0.818, { warmPath: path(0.4) })]))).toEqual(["b", "a"]);
  });

  it("keeps the incoming order of people who are still tied, and leaves the input alone", () => {
    const people = [match("a", 0.5), match("b", 0.7), match("c", 0.7)];
    expect(ids(byStrength(people))).toEqual(["b", "c", "a"]);
    expect(ids(people)).toEqual(["a", "b", "c"]);
  });
});

describe("topMatchIds", () => {
  it("picks the 3 strongest", () => {
    expect([...topMatchIds([match("a", 0.6), match("b", 0.9), match("c", 0.7), match("d", 0.8)])]).toEqual(["b", "d", "c"]);
  });

  it("never picks anyone under 50%, even if that leaves fewer than 3", () => {
    expect([...topMatchIds([match("a", 0.49), match("b", 0.5), match("c", 0.1)])]).toEqual(["b"]);
    expect(topMatchIds([match("a", 0.3)]).size).toBe(0);
  });

  it("leaves wildcards out, even with a score", () => {
    expect([...topMatchIds([match("w", 0.99, { lens: "wildcard" }), match("n", null), match("a", 0.6)])]).toEqual(["a"]);
  });
});

describe("the demo people", () => {
  const top = (persona: string, lenses: Lens[]) => {
    const bundle = JSON.parse(fs.readFileSync(`data/demo/${persona}.json`, "utf8")) as DemoBundle;
    const shown = visibleMatches(lenses, bundle.matches);
    const picked = topMatchIds(shown);
    return byStrength(shown).filter((m) => picked.has(m.id)).map((m) => m.name);
  };

  it("highlights the strongest people for both", () => {
    expect(top("R001", ["other", "been", "unusual"])).toEqual(["Lorena F.", "Marisa Q.", "Rubén H."]);
    expect(top("R076", ["other", "been", "unusual"])).toEqual(["Irene C.", "Mireia F.", "Adam N."]);
  });

  it("follows the lenses that are switched on", () => {
    expect(top("R001", ["other", "unusual"])).toEqual(["Marisa Q.", "Rubén H.", "Ramón C."]);
    expect(top("R076", ["other"])).toEqual([]); // Julien P., at 43%, isn't one: nobody there reaches 50%
  });
});
