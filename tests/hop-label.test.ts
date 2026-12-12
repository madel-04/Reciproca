import { describe, expect, it } from "vitest";
import { loadData } from "@/lib/data";
import { atCompany, companyName, hopCaption, hopLabel } from "@/lib/hop-label";
import type { Relation } from "@/lib/types";

const rel = (tipo_relacion: string, contexto: string, desde = 2021): Relation => ({
  persona_a: "A",
  persona_b: "B",
  tipo_relacion,
  contexto,
  desde,
  ultimo_contacto: "Este mes",
  cercania: "Media",
  confianza_para_pedir_ayuda: "Sí",
});

const EVENTS = "Se conocieron en eventos o comunidades del sector";
const COWORKERS = "Excompañeros/as";

describe("hopLabel", () => {
  it.each([
    ["Cliente o proveedor", "Encargos en Madrid", "freelance projects in Madrid, since 2021"],
    [EVENTS, "Cultura, medios y diseño en Madrid", "culture, media and design in Madrid, since 2021"],
    [EVENTS, "Marketing y RR. HH. en Barcelona", "marketing and HR in Barcelona, since 2021"],
    [EVENTS, "Retail y moda en A Coruña", "retail and fashion in A Coruña, since 2021"],
    ["Recruiter y candidato/a", "Proceso de selección de Iryna L.", "hiring process with Iryna L., since 2021"],
    [COWORKERS, "Motoria (E024), otra oficina", "Motoria, another office, since 2021"],
    [COWORKERS, "Bransera (E107)", "Bransera, since 2021"],
    [COWORKERS, "Hospital público · Madrid (E169)", "public hospital in Madrid, since 2021"],
    ["Compañeros/as de estudios", "Estudios de derecho", "law studies, since 2021"],
    ["Compañeros/as de estudios", "Estudios de arquitectura", "architecture school, since 2021"],
    ["Amigos/as o conocidos/as de la ciudad", "Sevilla", "friends in Sevilla, since 2021"],
    ["Contacto online sin trato", "LinkedIn u otra red", "LinkedIn, since 2021"],
  ])("%s / %s", (tipo, contexto, label) => {
    expect(hopLabel(rel(tipo, contexto))).toBe(label);
  });

  it("leaves the year out when it is unknown", () => {
    expect(hopLabel(rel("Cliente o proveedor", "Encargos en Bilbao", 0))).toBe("freelance projects in Bilbao");
  });

  it("also translates hops that only carry the contexto", () => {
    expect(hopCaption({ id: "B", name: "B", contexto: "Encargos en Madrid" })).toBe("freelance projects in Madrid");
  });
});

describe("company names", () => {
  it("keeps names and describes public bodies in English", () => {
    expect(companyName("Brújula Media")).toBe("Brújula Media");
    expect(companyName("Ayuntamiento · Sevilla")).toBe("City council in Sevilla");
    expect(atCompany("Grupo Tornal")).toBe("Grupo Tornal");
    expect(atCompany("Instituto o colegio público · Extranjero (Reino Unido)")).toBe("a public school in the United Kingdom");
  });
});

// The check for the whole kit: take the names out of the label (people, companies and cities stay as
// they are), then nothing that is left may be a word of the Spanish original.
const { personas, companies, relations } = loadData();
const isPublicBody = (name: string) => name.includes(" · ");
const NAMES = [
  ...personas.flatMap((p) => [p.nombre_ficticio, p.ciudad]),
  ...[...companies.values()].flatMap((c) => (isPublicBody(c.nombre) ? [c.nombre.split(" · ")[1]] : [c.nombre])),
]
  .map((n) => n.trim())
  .filter((n) => n && !n.startsWith("Extranjero"));
const LONGEST_FIRST = [...new Set(NAMES)].sort((a, b) => b.length - a.length);
/** Countries and continents named the same way in both languages, and words English shares with Spanish. */
const SAME_IN_ENGLISH = new Set(["argentina", "asia", "venezuela", "linkedin", "marketing", "retail", "hospital", "sector"]);

const words = (text: string) => text.toLowerCase().match(/\p{L}+/gu) ?? [];
/** A name only counts as a whole: "León" must not cut "Leonor" in half. */
function withoutNames(text: string): string {
  let out = text;
  for (const name of LONGEST_FIRST) {
    if (!out.includes(name)) continue;
    const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    out = out.replace(new RegExp(`(?<!\\p{L})${escaped}(?!\\p{L})`, "gu"), " ");
  }
  return out;
}

/** Spanish words left in `label`, a translation of `originals`. */
function spanishLeft(label: string, ...originals: string[]): string[] {
  const spanish = new Set(originals.flatMap((o) => words(withoutNames(o))));
  return words(withoutNames(label)).filter((w) => !SAME_IN_ENGLISH.has(w) && (spanish.has(w) || /[áéíóúñü]/.test(w)));
}

describe("no Spanish in any label of the kit", () => {
  it("would notice an untranslated label", () => {
    expect(spanishLeft("derecho studies, since 2020", "Estudios de derecho")).toEqual(["derecho"]);
    expect(spanishLeft("Encargos en Madrid, since 2021", "Encargos en Madrid")).toEqual(["encargos", "en"]);
    expect(spanishLeft("Motoria , otra oficina", "Motoria (E024), otra oficina")).toEqual(["otra", "oficina"]);
  });

  it("translates every reported relationship", () => {
    const reported = relations.filter((r) => !r.hidden);
    expect(reported).toHaveLength(415);
    const bad = reported.filter((r) => spanishLeft(hopLabel(r), r.contexto, r.tipo_relacion).length);
    expect(bad.map((r) => `${r.contexto} → ${hopLabel(r)}`)).toEqual([]);
  });

  it("translates every hidden ex-colleague tie", () => {
    const hidden = relations.filter((r) => r.hidden);
    expect(hidden.length).toBeGreaterThan(0);
    const bad = hidden.filter((r) => spanishLeft(hopLabel(r), r.empresa ?? "").length);
    expect(bad.map(hopLabel)).toEqual([]);
  });

  it("translates every company a door can lead to", () => {
    const names = [...companies.values()].map((c) => c.nombre);
    expect(names.filter((n) => spanishLeft(companyName(n), n).length)).toEqual([]);
  });
});
