import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { giveBackFor, OFFER_TABLE } from "@/lib/give-back";
import type { RawPersona } from "@/lib/types";

const person = (id: string, f: Partial<Record<string, string>>) =>
  ({ id, nombre_ficticio: id, ciudad: "Sevilla", sector: "", area: "Tecnología", rol_actual: "", ...f }) as unknown as RawPersona;

describe("giveBackFor", () => {
  it("matches an offer to a goal it serves, with a neutral template sentence", () => {
    const me = person("A", { p22_puede_ayudar: "Mentoría en mi campo; Preparar entrevistas" });
    const them = person("B", { p10_objetivos: "Cambiar de trabajo", area: "Salud" });
    const g = giveBackFor(me, them);
    expect(g).toEqual({
      offer: "Preparar entrevistas",
      goal: "Cambiar de trabajo",
      text: "Help them prepare for interviews: they want to change jobs.",
    });
    expect(g!.text).not.toMatch(/\b(she|he|her|his)\b/i);
  });

  it("returns null when nothing fits instead of stretching", () => {
    const me = person("A", { p22_puede_ayudar: "Preparar entrevistas" });
    expect(giveBackFor(me, person("B", { p10_objetivos: "Conseguir clientes; Levantar inversión" }))).toBeNull();
    expect(giveBackFor(me, person("C", { p10_objetivos: "Mudarme de ciudad o país" }))).toBeNull();
    expect(giveBackFor(me, person("D", { p10_objetivos: "" }))).toBeNull();
  });

  it("returns null without a known user, or for the user themself", () => {
    const them = person("B", { p10_objetivos: "Cambiar de trabajo" });
    expect(giveBackFor(undefined, them)).toBeNull();
    const me = person("A", { p22_puede_ayudar: "Preparar entrevistas", p10_objetivos: "Cambiar de trabajo" });
    expect(giveBackFor(me, me)).toBeNull();
  });

  it("counts mentoring only inside the user's own area", () => {
    const me = person("A", { p22_puede_ayudar: "Mentoría en mi campo", area: "Salud" });
    expect(giveBackFor(me, person("B", { p10_objetivos: "Encontrar mentor/a", area: "Educación" }))).toBeNull();
    expect(giveBackFor(me, person("C", { p10_objetivos: "Encontrar mentor/a", area: "Salud" }))?.text).toBe(
      "Mentor them in your field: they want to find a mentor.",
    );
  });

  it("offers introductions to meet locals only in the same city", () => {
    const me = person("A", { p22_puede_ayudar: "Presentar a gente de mi red", ciudad: "Sevilla" });
    expect(giveBackFor(me, person("B", { p10_objetivos: "Conocer gente en mi ciudad", ciudad: "Bilbao" }))).toBeNull();
    expect(giveBackFor(me, person("C", { p10_objetivos: "Conocer gente en mi ciudad", ciudad: "Sevilla" }))?.goal).toBe(
      "Conocer gente en mi ciudad",
    );
  });

  it("prefers the more specific offer, then the candidate's goal order", () => {
    const me = person("A", { p22_puede_ayudar: "Presentar a gente de mi red; Invertir o asesorar a startups" });
    const them = person("B", { p10_objetivos: "Ganar visibilidad; Encontrar cofundador/a o socios" });
    expect(giveBackFor(me, them)).toMatchObject({ offer: "Invertir o asesorar a startups", goal: "Encontrar cofundador/a o socios" });

    const intro = person("C", { p22_puede_ayudar: "Presentar a gente de mi red" });
    expect(giveBackFor(intro, them)?.goal).toBe("Ganar visibilidad");
  });
});

describe("OFFER_TABLE against the kit", () => {
  const rows: RawPersona[] = JSON.parse(
    fs.readFileSync(path.join(process.cwd(), "data", "kit_hackathon_networking", "json", "respuestas.json"), "utf8"),
  );
  const answers = (col: string) =>
    new Set(rows.flatMap((r) => String(r[col] ?? "").split(";").map((s) => s.trim().normalize("NFC")).filter(Boolean)));

  it("uses option strings that exist in the survey data (no typos or accent drift)", () => {
    const offers = answers("p22_puede_ayudar");
    const goals = answers("p10_objetivos");
    for (const { offer, serves } of OFFER_TABLE) {
      expect(offers, offer).toContain(offer);
      for (const s of serves) expect(goals, s.goal).toContain(s.goal);
    }
  });

  it("gives R001 (the demo persona) an intro offer for R048, who wants clients", () => {
    const byId = new Map(rows.map((r) => [r.id, r]));
    expect(giveBackFor(byId.get("R001"), byId.get("R048"))?.text).toBe(
      "Introduce them to people in your network: they want to find clients.",
    );
  });
});
