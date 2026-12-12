import { describe, expect, it } from "vitest";
import { inferHiddenTies, recencyLabel, referenceMonth } from "@/lib/hidden-ties";
import type { Company, Relation, WorkStint } from "@/lib/types";

const NOW = { y: 2026, m: 12 };

const stint = (persona_id: string, empresa_id: string, inicio: string, fin = ""): WorkStint => ({
  persona_id,
  orden: 1,
  empresa_id,
  empresa: empresa_id,
  descripcion: "",
  area: "",
  ciudad: "",
  puesto: "",
  inicio,
  fin,
  actual: fin ? "No" : "Sí",
});

const company = (empresa_id: string, nombre: string, tamano: string): Company => ({
  empresa_id,
  nombre,
  descripcion: "",
  area: "",
  tamano,
  ciudad: "",
  tipo: "Privada",
});

const companies = new Map([
  ["BIG", company("BIG", "Bigcorp", "Gran empresa (250+)")],
  ["SMALL", company("SMALL", "Tinyco", "Pequeña empresa o startup (<50)")],
  ["PYME", company("PYME", "Midco", "Pyme (50-250)")],
]);

const infer = (history: WorkStint[], existing: Relation[] = []) => inferHiddenTies(history, companies, existing, NOW);

describe("inferHiddenTies", () => {
  it("links two people whose stints at the same company overlap, as a hidden ex-colleague tie", () => {
    const ties = infer([stint("A", "BIG", "2018-01", "2021-06"), stint("B", "BIG", "2020-03", "2023-01")]);
    expect(ties).toEqual([
      {
        persona_a: "A",
        persona_b: "B",
        tipo_relacion: "Excompañeros/as",
        contexto: "Worked together at Bigcorp until 2021",
        desde: 2020,
        ultimo_contacto: "Hace más de 3 años",
        cercania: "Débil",
        confianza_para_pedir_ayuda: "Quizá",
        hidden: true,
        empresa: "Bigcorp",
        hasta: 2021,
      },
    ]);
  });

  it("needs at least one month of overlap: back-to-back stints don't count", () => {
    expect(infer([stint("A", "BIG", "2018-01", "2021-06"), stint("B", "BIG", "2021-06", "2023-01")])).toEqual([]);
    expect(infer([stint("A", "BIG", "2018-01", "2019-01"), stint("B", "BIG", "2020-01", "2023-01")])).toEqual([]);
  });

  it("never pairs self-employed people (no empresa_id)", () => {
    expect(infer([stint("A", "", "2018-01", "2022-01"), stint("B", "", "2019-01", "2023-01")])).toEqual([]);
  });

  it("leaves out people who still work together (current colleagues)", () => {
    expect(infer([stint("A", "BIG", "2018-01"), stint("B", "BIG", "2020-01")])).toEqual([]);
  });

  it("uses today as the end of an ongoing stint when only one of them left", () => {
    const [t] = infer([stint("A", "BIG", "2018-01"), stint("B", "BIG", "2020-01", "2026-09")]);
    expect(t.ultimo_contacto).toBe("Hace 1-6 meses");
    expect(t.hasta).toBe(2026);
  });

  it("skips pairs already linked in relaciones, in either direction", () => {
    const existing = [{ persona_a: "B", persona_b: "A" } as Relation];
    expect(infer([stint("A", "BIG", "2018-01", "2022-01"), stint("B", "BIG", "2019-01", "2023-01")], existing)).toEqual([]);
  });

  it("is Media only for 12+ months together at a company under 250 people", () => {
    const close = (empresa: string, from: string, to: string) =>
      infer([stint("A", empresa, from, to), stint("B", empresa, from, to)])[0].cercania;
    expect(close("SMALL", "2020-01", "2021-01")).toBe("Media");
    expect(close("PYME", "2020-01", "2022-01")).toBe("Media");
    expect(close("SMALL", "2020-01", "2020-12")).toBe("Débil"); // 11 months
    expect(close("BIG", "2015-01", "2022-01")).toBe("Débil");
  });

  it("keeps one tie per pair: the most recent overlap", () => {
    const ties = infer([
      stint("A", "BIG", "2010-01", "2015-01"),
      stint("B", "BIG", "2011-01", "2015-01"),
      stint("A", "SMALL", "2019-01", "2022-01"),
      stint("B", "SMALL", "2019-06", "2022-01"),
    ]);
    expect(ties).toHaveLength(1);
    expect(ties[0]).toMatchObject({ empresa: "Tinyco", hasta: 2022, cercania: "Media" });
  });
});

describe("recencyLabel", () => {
  it("maps months since the overlap ended to the relaciones levels", () => {
    expect(recencyLabel(0)).toBe("Este mes");
    expect(recencyLabel(6)).toBe("Hace 1-6 meses");
    expect(recencyLabel(12)).toBe("Hace 6-12 meses");
    expect(recencyLabel(36)).toBe("Hace 1-3 años");
    expect(recencyLabel(37)).toBe("Hace más de 3 años");
  });
});

describe("referenceMonth", () => {
  it("is the latest survey month", () => {
    expect(referenceMonth(["2026-11-18", "2026-12-03", "bad"])).toEqual({ y: 2026, m: 12 });
  });
});
