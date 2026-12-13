import fs from "node:fs";
import { describe, expect, it } from "vitest";
import { doorsThrough, matchesThrough } from "@/lib/introductions";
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
    contact,
    leads: (name: string) => matchesThrough(contact(name).id, shown).map((m) => m.name),
    doors: (name: string) => doorsThrough(contact(name).id, doors).map((d) => [d.companyName, d.insider.name]),
  };
};

describe("what a contact leads to, in the demo", () => {
  const sergio = demo("R076");

  it("Beatriz V. leads to Julien P. and Ignacio R., and says how you know each other", () => {
    expect(sergio.leads("Beatriz V.").sort()).toEqual(["Ignacio R.", "Julien P."]);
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

  it("has words, in every page language, for how close every contact is", () => {
    for (const c of [...sergio.contacts, ...demo("R001").contacts]) {
      expect(c.label).toBeTruthy();
      for (const lang of SITE_LANGS) expect(MESSAGES[lang].contact.closeness[c.cercania], `${lang} ${c.cercania}`).toBeTruthy();
    }
  });
});
