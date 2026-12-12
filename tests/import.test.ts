import path from "node:path";
import { describe, expect, it } from "vitest";
import { loadAreas, loadCapabilities, PROJECT_ROOT } from "@/lib/config";
import { openDb } from "@/lib/db";
import { runImport } from "@/lib/import/importer";
import { isRecruiterRole, mapPerson, mapRelation, yesNo } from "@/lib/import/mappers";

const csvDir = path.join(PROJECT_ROOT, "data", "kit_hackathon_networking", "csv");
const NOW = "2026-12-11T00:00:00.000Z";

function freshImport(defaultOptIn = true) {
  const db = openDb(":memory:");
  const summary = runImport(db, { csvDir, areas: loadAreas(), capabilities: loadCapabilities(), defaultOptIn, now: NOW });
  return { db, summary };
}

describe("mappers", () => {
  const base = { id: "R999", nombre_ficticio: "Ana P.", area: "Salud", rol_actual: "Enfermera" };

  it("maps empty cells to null and keeps the raw row", () => {
    const p = mapPerson({ ...base, cambios_recientes: "   " }, { defaultOptIn: true, now: NOW });
    expect(p.recent_changes).toBeNull();
    expect(JSON.parse(p.survey_json).id).toBe("R999");
  });

  it("an explicit opt_in column overrides the default", () => {
    expect(mapPerson({ ...base, opt_in: "No" }, { defaultOptIn: true, now: NOW }).opt_in).toBe(0);
    expect(mapPerson({ ...base, opt_in: "Sí" }, { defaultOptIn: false, now: NOW }).opt_in).toBe(1);
    expect(mapPerson(base, { defaultOptIn: false, now: NOW }).opt_in).toBe(0);
  });

  it("rejects rows without id or area", () => {
    expect(() => mapPerson({ ...base, id: "" }, { defaultOptIn: true, now: NOW })).toThrow();
    expect(() => mapPerson({ ...base, area: "" }, { defaultOptIn: true, now: NOW })).toThrow();
  });

  it("detects recruiter roles", () => {
    expect(isRecruiterRole("Talent acquisition manager en scale-up")).toBe(true);
    expect(isRecruiterRole("Headhunter independiente")).toBe(true);
    expect(isRecruiterRole("Jefa de selección de materiales")).toBe(false);
    expect(isRecruiterRole("Arquitecta de proyectos")).toBe(false);
  });

  it("parses yes/no cells", () => {
    expect(yesNo("Sí")).toBe(true);
    expect(yesNo("No")).toBe(false);
    expect(yesNo("")).toBeNull();
    expect(yesNo("Quizá")).toBeNull();
  });

  it("nulls unknown trust values", () => {
    expect(mapRelation({ persona_a: "R1", persona_b: "R2", confianza_para_pedir_ayuda: "Tal vez" }).trust).toBeNull();
    expect(mapRelation({ persona_a: "R1", persona_b: "R2", confianza_para_pedir_ayuda: "Quizá" }).trust).toBe("Quizá");
  });
});

describe("import (demo data)", () => {
  it("loads every row with no warnings", () => {
    const { summary } = freshImport();
    expect(summary.counts).toMatchObject({ person: 200, company: 655, job: 788, relation: 415, capability: 25 });
    expect(summary.warnings).toEqual([]);
    expect(summary.recruiters).toHaveLength(8);
  });

  it("every person area is one of the 15 configured areas", () => {
    const { db } = freshImport();
    const areas = new Set(loadAreas().areas);
    const rows = db.prepare("SELECT DISTINCT area FROM person").all() as { area: string }[];
    for (const r of rows) expect(areas.has(r.area)).toBe(true);
  });

  it("respects --no-default-opt-in", () => {
    const { summary } = freshImport(false);
    expect(summary.optedIn).toBe(0);
  });

  it("is idempotent and keeps the evidence index across re-imports", () => {
    const { db } = freshImport();
    db.prepare(`INSERT INTO person_capability (id, person_id, capability_id, evidence_quote, source_field, strength, verified, created_at)
                VALUES ('pc1', 'R001', 'project_management', 'jefa de proyectos', 'trajectory', 'medium', 1, ?)`).run(NOW);
    db.prepare("UPDATE capability_industry SET evidence_count = 3 WHERE capability_id = 'project_management' AND area = 'Construcción e inmobiliaria'").run();

    const again = runImport(db, { csvDir, areas: loadAreas(), capabilities: loadCapabilities(), defaultOptIn: true, now: NOW });
    expect(again.counts).toMatchObject({ person: 200, job: 788, relation: 415, capability: 25 });
    expect(again.preservedEvidenceRows).toBe(1);
    const row = db.prepare("SELECT evidence_count FROM capability_industry WHERE capability_id = 'project_management' AND area = 'Construcción e inmobiliaria'").get() as { evidence_count: number };
    expect(row.evidence_count).toBe(3);
  });

  it("stores relations once and both endpoints exist", () => {
    const { db } = freshImport();
    const orphans = db.prepare(`SELECT COUNT(*) AS n FROM relation r
      WHERE NOT EXISTS (SELECT 1 FROM person WHERE id = r.person_a) OR NOT EXISTS (SELECT 1 FROM person WHERE id = r.person_b)`).get() as { n: number };
    expect(orphans.n).toBe(0);
  });
});
