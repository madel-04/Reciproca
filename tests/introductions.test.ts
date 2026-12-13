import fs from "node:fs";
import { describe, expect, it } from "vitest";
import { doorGroups, doorsThrough, matchesThrough } from "@/lib/introductions";
import { MESSAGES } from "@/lib/i18n";
import { SITE_LANGS } from "@/lib/site-language";
import { LENSES, type DemoBundle } from "@/lib/types";
import { byStrength, visibleMatches } from "@/lib/visible-matches";

const demo = (persona: string) => {
  const bundle = JSON.parse(fs.readFileSync(`data/demo/${persona}.json`, "utf8")) as DemoBundle;
  const { contacts, doors } = bundle.matches.other!;
  const shown = byStrength(visibleMatches(LENSES.map((l) => l.id), bundle.matches));
  const contact = (name: string) => contacts.find((c) => c.name === name)!;
  return {
    contacts,
    allDoors: doors,
    contact,
    leads: (name: string) => matchesThrough(contact(name).id, shown).map((m) => m.name),
    doors: (name: string) => doorsThrough(contact(name).id, doors).map((d) => [d.companyName, d.insider.name]),
  };
};

describe("what a contact leads to, in the demo", () => {
  const sergio = demo("R076");

  it("Beatriz V. leads to Toni E., and says how you know each other", () => {
    expect(sergio.leads("Beatriz V.")).toEqual(["Toni E."]);
    expect(sergio.contact("Beatriz V.").label).toBe("freelance projects in Madrid, since 2021");
  });

  it("leads to nobody when no path on the map goes through them", () => {
    expect(sergio.leads("Rubén L.")).toEqual([]);
    expect(sergio.doors("Rubén L.")).toEqual([]);
  });

  it("is a door into a company they worked at, even if the best path to them goes through someone else", () => {
    expect(sergio.doors("Joaquín G.")).toEqual([["Panbarel Producciones", "Joaquín G."]]);
    expect(sergio.doors("Marcos P.")).toEqual([["Brújula Media", "Marcos P."]]);
    expect(sergio.doors("Lucía V.")).toEqual([["Brújula Media", "Marcos P."]]);
  });

  it("only calls a company theirs when they wrote it: the others say they come from the survey", () => {
    const doors = demo("R076").allDoors;
    const groups = (written: string) =>
      doorGroups(doors, written, { doors: "target", doorsSurvey: "survey" }).map((g) => [g.title, ...g.doors.map((d) => d.companyName)]);
    expect(groups("Break into TV fiction")).toEqual([["survey", "Panbarel Producciones", "Brújula Media"]]);
    expect(groups("Work at Brújula Media")).toEqual([["target", "Brújula Media"], ["survey", "Panbarel Producciones"]]);
    expect(groups("Brújula Media or Panbarel")).toEqual([["target", "Panbarel Producciones", "Brújula Media"]]);
  });

  it("has words, in every page language, for how close every contact is", () => {
    for (const c of [...sergio.contacts, ...demo("R001").contacts]) {
      expect(c.label).toBeTruthy();
      for (const lang of SITE_LANGS) expect(MESSAGES[lang].contact.closeness[c.cercania], `${lang} ${c.cercania}`).toBeTruthy();
    }
  });
});
