import fs from "node:fs";
import { describe, expect, it } from "vitest";
import { companyProblems, textProblems, unknownNames } from "@/lib/company-check";
import { companyCore, namesCompany, splitByNamed } from "@/lib/company-names";
import { demoPath } from "@/lib/data";
import { gapsPrompt, introPrompt } from "@/lib/engine";
import { DEMO_EXAMPLE, DEMO_PERSONAS, exampleFor } from "@/lib/examples";
import type { DemoBundle } from "@/lib/types";

const marisol = { personaId: "R001", goal: DEMO_EXAMPLE.goal, have: DEMO_EXAMPLE.have };
const sergio = exampleFor("R076")!;

describe("namesCompany", () => {
  it("finds a company by its full name or its distinctive part, whatever the case and accents", () => {
    expect(companyCore("Marenta Hoteles")).toBe("Marenta");
    expect(companyCore("Estudio Lofasol")).toBe("Lofasol");
    expect(namesCompany("I want to work at Marenta Hoteles.", "Marenta Hoteles")).toBe(true);
    expect(namesCompany("somewhere like lofasol, maybe", "Estudio Lofasol")).toBe(true);
    expect(namesCompany("brujula media or similar", "Brújula Media")).toBe(true);
  });

  it("isn't fooled by the kind of company or by part of a word", () => {
    expect(namesCompany("I want to work in an estudio", "Estudio Lofasol")).toBe(false);
    expect(namesCompany("hoteles and tourism", "Marenta Hoteles")).toBe(false);
    expect(namesCompany("Viventalia", "Viventa")).toBe(false);
    expect(namesCompany("", "Viventa")).toBe(false);
  });

  it("splits the doors box: what they wrote, and what only the survey has", () => {
    const companies = ["Panbarel Producciones", "Brújula Media"];
    expect(splitByNamed("A job at Brújula Media", companies, (c) => c)).toEqual({
      named: ["Brújula Media"],
      unnamed: ["Panbarel Producciones"],
    });
  });
});

describe("gapsPrompt", () => {
  it("marks the companies only the survey has, and asks to say so", () => {
    const p = gapsPrompt(marisol);
    expect(p.user).toContain("only in their survey: Marenta Hoteles; Viventa; Estudio Lofasol");
    expect(p.user).not.toContain("written in the Goal or the Background:");
    expect(p.user).not.toContain("p26_empresas_objetivo");
    expect(p.system).toContain("in your survey you listed");
  });

  it("tells them apart from the companies the user wrote", () => {
    const p = gapsPrompt({ personaId: "R076", goal: "Get into Brújula Media", have: "" });
    expect(p.user).toContain("written in the Goal or the Background: Brújula Media\n");
    expect(p.user).toContain("only in their survey: Panbarel Producciones");
    expect(gapsPrompt(sergio).user).not.toContain("only in their survey:");
  });

  it("without a person selected, has no survey and allows no company the user didn't write", () => {
    const p = gapsPrompt({ goal: "Work in hotels", have: "An architecture degree" });
    expect(p.user).toBe("Goal: Work in hotels\nBackground (what they already have): An architecture degree\n\n\n");
    expect(p.system).toContain("Never name a company, brand or organisation that isn't written there");
    expect(p.system).not.toContain("survey");
  });

  it("with a CV attached, lets Claude name what is in it as long as it says so", () => {
    const p = gapsPrompt({ goal: "Work in hotels", have: "", documents: ["JVBERi0="] });
    expect(p.user).toContain("(see the attached documents)");
    expect(p.system).toContain("with the attached PDFs, are all you know");
    expect(p.system).toContain("your CV shows");
    expect(gapsPrompt({ goal: "Work in hotels", have: "" }).system).not.toContain("PDF");
  });
});

describe("introPrompt", () => {
  it("doesn't get the companies on the survey's target list: a draft has no room to say where they come from", () => {
    expect(introPrompt({ personaId: "R001", matchId: "R048" }).user).not.toMatch(/p26|Marenta|Viventa|Lofasol/);
  });
});

describe("textProblems", () => {
  const opts = { written: `${marisol.goal}\n${marisol.have}`, targets: ["Marenta Hoteles", "Estudio Lofasol"], given: gapsPrompt(marisol).user };

  it("catches the texts that started this (#105)", () => {
    expect(textProblems("A warm way into Marenta Hoteles and Viventa", opts)).toHaveLength(1);
    expect(textProblems("Both are on your target list, but you have no contact at either.", opts)).toHaveLength(1);
    expect(textProblems("Rocío A. used to work at Estudio Lofasol, one of your three target companies.", opts)).toHaveLength(2);
  });

  it("accepts a company from the survey when the text says so, and one the user wrote", () => {
    expect(textProblems("In your survey you listed Marenta Hoteles, and you know nobody there.", opts)).toEqual([]);
    expect(textProblems("Marenta Hoteles hires through contacts.", { ...opts, written: "A job at Marenta" })).toEqual([]);
  });

  it("catches a survey answer passed off as what the user typed, when a person is selected", () => {
    const gap = { id: "g1", type: "people" as const, title: "Local peers" };
    const problems = (personaId: string | null, why: string) =>
      companyProblems({ ...marisol, personaId, gaps: { gaps: [{ ...gap, why }], overlooked: "" } });
    expect(problems("R001", "You said your contacts are in another country.")).toHaveLength(1);
    expect(problems("R001", "In your survey you said your contacts are in another country.")).toEqual([]);
    expect(problems(null, "You said you want to meet architects.")).toEqual([]);
  });

  it("catches a company that comes from nowhere", () => {
    expect(textProblems("Banco Alcor hires architects.", opts)).toHaveLength(1);
    expect(unknownNames("You know nobody at Meliá or in Sevilla.", opts.given)).toEqual(["Meliá"]);
  });
});

describe("demo bundles", () => {
  for (const id of DEMO_PERSONAS) {
    it(`${id} names no company without saying where it comes from`, () => {
      const bundle: DemoBundle = JSON.parse(fs.readFileSync(demoPath(id)!, "utf8"));
      expect(companyProblems(bundle)).toEqual([]);
    });
  }
});
