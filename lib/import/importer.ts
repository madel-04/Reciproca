import fs from "node:fs";
import path from "node:path";
import { parse } from "csv-parse/sync";
import type { AreasConfig, Capability } from "../config";
import { tx, type Db } from "../db";
import { mapCompany, mapJob, mapPerson, mapRelation, type CsvRow } from "./mappers";

export interface ImportOptions {
  csvDir: string;
  areas: AreasConfig;
  capabilities: Capability[];
  /** Used when the CSV has no opt_in column (the demo data). */
  defaultOptIn: boolean;
  now?: string;
}

export interface ImportSummary {
  counts: Record<"person" | "company" | "job" | "relation" | "capability" | "capability_industry", number>;
  optedIn: number;
  recruiters: { id: string; role: string | null }[];
  byArea: [string, number][];
  bySeniority: [string, number][];
  relationsByTrust: [string, number][];
  peopleWithoutRelations: number;
  peopleWithoutTrustedRelation: number;
  preservedEvidenceRows: number;
  warnings: string[];
}

export function readCsv(csvDir: string, file: string): CsvRow[] {
  const raw = fs.readFileSync(path.join(csvDir, file), "utf8");
  return parse(raw, { columns: true, bom: true, skip_empty_lines: true }) as CsvRow[];
}

/**
 * Imports the demo CSVs into the database. Idempotent:
 *  - people and companies are upserted (so the evidence index survives a re-import),
 *  - jobs and relations are replaced,
 *  - the capability taxonomy is synced from YAML without touching evidence counts.
 */
export function runImport(db: Db, opts: ImportOptions): ImportSummary {
  const now = opts.now ?? new Date().toISOString();
  const warnings: string[] = [];
  const knownAreas = new Set(opts.areas.areas);

  const people = readCsv(opts.csvDir, "respuestas.csv").map((r) => mapPerson(r, { defaultOptIn: opts.defaultOptIn, now }));
  const companies = readCsv(opts.csvDir, "empresas.csv").map(mapCompany);
  const jobs = readCsv(opts.csvDir, "historial_laboral.csv").map(mapJob);
  const relations = readCsv(opts.csvDir, "relaciones.csv").map(mapRelation);

  const personIds = new Set(people.map((p) => p.id));
  const companyIds = new Set(companies.map((c) => c.id));

  for (const p of people) {
    if (!knownAreas.has(p.area)) warnings.push(`person ${p.id}: unknown area "${p.area}"`);
  }
  const validJobs = jobs.filter((j) => {
    if (!personIds.has(j.person_id)) {
      warnings.push(`job ${j.id}: unknown person, skipped`);
      return false;
    }
    if (j.company_id && !companyIds.has(j.company_id)) {
      warnings.push(`job ${j.id}: unknown company ${j.company_id}, company_id cleared`);
      j.company_id = null;
    }
    return true;
  });
  const seenPairs = new Set<string>();
  const validRelations = relations.filter((r) => {
    if (!personIds.has(r.person_a) || !personIds.has(r.person_b)) {
      warnings.push(`relation ${r.id}: unknown person, skipped`);
      return false;
    }
    if (r.person_a === r.person_b) {
      warnings.push(`relation ${r.id}: self-relation, skipped`);
      return false;
    }
    const key = [r.person_a, r.person_b].sort().join("|");
    if (seenPairs.has(key)) {
      warnings.push(`relation ${r.id}: duplicate pair, skipped`);
      return false;
    }
    seenPairs.add(key);
    if (r.trust === null) warnings.push(`relation ${r.id}: missing/unknown trust value`);
    return true;
  });

  tx(db, () => {
    const upsertPerson = db.prepare(`
      INSERT INTO person (id, name, city, region, area, sector, role, seniority, years_experience, org_type,
        education, trajectory, recent_changes, employment_status, challenge, goals, seeking,
        network_satisfaction, can_help, mentoring_topic, hiring, reply_trigger, language,
        is_recruiter, opt_in, survey_json, imported_at)
      VALUES (:id, :name, :city, :region, :area, :sector, :role, :seniority, :years_experience, :org_type,
        :education, :trajectory, :recent_changes, :employment_status, :challenge, :goals, :seeking,
        :network_satisfaction, :can_help, :mentoring_topic, :hiring, :reply_trigger, :language,
        :is_recruiter, :opt_in, :survey_json, :imported_at)
      ON CONFLICT(id) DO UPDATE SET
        name=excluded.name, city=excluded.city, region=excluded.region, area=excluded.area,
        sector=excluded.sector, role=excluded.role, seniority=excluded.seniority,
        years_experience=excluded.years_experience, org_type=excluded.org_type, education=excluded.education,
        trajectory=excluded.trajectory, recent_changes=excluded.recent_changes,
        employment_status=excluded.employment_status, challenge=excluded.challenge, goals=excluded.goals,
        seeking=excluded.seeking, network_satisfaction=excluded.network_satisfaction,
        can_help=excluded.can_help, mentoring_topic=excluded.mentoring_topic, hiring=excluded.hiring,
        reply_trigger=excluded.reply_trigger, language=excluded.language,
        is_recruiter=excluded.is_recruiter, opt_in=excluded.opt_in,
        survey_json=excluded.survey_json, imported_at=excluded.imported_at`);
    for (const p of people) upsertPerson.run({ ...p });

    const upsertCompany = db.prepare(`
      INSERT INTO company (id, name, description, area, size, city, type)
      VALUES (:id, :name, :description, :area, :size, :city, :type)
      ON CONFLICT(id) DO UPDATE SET name=excluded.name, description=excluded.description,
        area=excluded.area, size=excluded.size, city=excluded.city, type=excluded.type`);
    for (const c of companies) upsertCompany.run({ ...c });

    db.exec("DELETE FROM job; DELETE FROM relation;");
    const insJob = db.prepare(`
      INSERT INTO job (id, person_id, seq, company_id, company_name, description, area, city, title, start_ym, end_ym, is_current)
      VALUES (:id, :person_id, :seq, :company_id, :company_name, :description, :area, :city, :title, :start_ym, :end_ym, :is_current)`);
    for (const j of validJobs) insJob.run({ ...j });

    const insRel = db.prepare(`
      INSERT INTO relation (id, person_a, person_b, type, context, since_year, last_contact, closeness, trust)
      VALUES (:id, :person_a, :person_b, :type, :context, :since_year, :last_contact, :closeness, :trust)`);
    for (const r of validRelations) insRel.run({ ...r });

    syncCapabilities(db, opts.capabilities, warnings);
  });

  return summarize(db, warnings);
}

/** Upserts the YAML taxonomy. Keeps evidence_count; demotes seeds removed from the YAML. */
export function syncCapabilities(db: Db, capabilities: Capability[], warnings: string[]): void {
  const upsertCap = db.prepare(`
    INSERT INTO capability (id, name, definition, keywords) VALUES (:id, :name, :definition, :keywords)
    ON CONFLICT(id) DO UPDATE SET name=excluded.name, definition=excluded.definition, keywords=excluded.keywords`);
  const upsertMap = db.prepare(`
    INSERT INTO capability_industry (capability_id, area, prior_weight, evidence_count, is_seed)
    VALUES (:capability_id, :area, :prior_weight, 0, 1)
    ON CONFLICT(capability_id, area) DO UPDATE SET prior_weight=excluded.prior_weight, is_seed=1`);

  db.exec("UPDATE capability_industry SET is_seed = 0, prior_weight = 0");
  for (const c of capabilities) {
    upsertCap.run({ id: c.id, name: c.name, definition: c.definition, keywords: JSON.stringify(c.keywords) });
    for (const ind of c.industries) upsertMap.run({ capability_id: c.id, area: ind.area, prior_weight: ind.prior_weight });
  }

  // Capabilities dropped from the YAML: remove if nothing references them.
  const yamlIds = new Set(capabilities.map((c) => c.id));
  const dbIds = db.prepare("SELECT id FROM capability").all() as { id: string }[];
  for (const { id } of dbIds) {
    if (yamlIds.has(id)) continue;
    const refs = db.prepare("SELECT COUNT(*) AS n FROM person_capability WHERE capability_id = ?").get(id) as { n: number };
    if (refs.n > 0) {
      warnings.push(`capability ${id}: removed from YAML but has ${refs.n} evidence rows; kept`);
      continue;
    }
    db.prepare("DELETE FROM capability_industry WHERE capability_id = ?").run(id);
    db.prepare("DELETE FROM capability WHERE id = ?").run(id);
  }
  // Non-seed mappings with no evidence carry no information.
  db.exec("DELETE FROM capability_industry WHERE is_seed = 0 AND evidence_count = 0");
}

function count(db: Db, table: string): number {
  return (db.prepare(`SELECT COUNT(*) AS n FROM ${table}`).get() as { n: number }).n;
}

function groupBy(db: Db, sql: string): [string, number][] {
  return (db.prepare(sql).all() as { k: string | null; n: number }[]).map((r) => [r.k ?? "(vacío)", r.n]);
}

export function summarize(db: Db, warnings: string[] = []): ImportSummary {
  return {
    counts: {
      person: count(db, "person"),
      company: count(db, "company"),
      job: count(db, "job"),
      relation: count(db, "relation"),
      capability: count(db, "capability"),
      capability_industry: count(db, "capability_industry"),
    },
    optedIn: (db.prepare("SELECT COUNT(*) AS n FROM person WHERE opt_in = 1").get() as { n: number }).n,
    recruiters: db.prepare("SELECT id, role FROM person WHERE is_recruiter = 1 ORDER BY id").all() as { id: string; role: string | null }[],
    byArea: groupBy(db, "SELECT area AS k, COUNT(*) AS n FROM person GROUP BY area ORDER BY n DESC, k"),
    bySeniority: groupBy(db, "SELECT seniority AS k, COUNT(*) AS n FROM person GROUP BY seniority ORDER BY n DESC, k"),
    relationsByTrust: groupBy(db, "SELECT trust AS k, COUNT(*) AS n FROM relation GROUP BY trust ORDER BY n DESC"),
    peopleWithoutRelations: (db.prepare(`
      SELECT COUNT(*) AS n FROM person p
      WHERE NOT EXISTS (SELECT 1 FROM relation r WHERE r.person_a = p.id OR r.person_b = p.id)`).get() as { n: number }).n,
    peopleWithoutTrustedRelation: (db.prepare(`
      SELECT COUNT(*) AS n FROM person p
      WHERE NOT EXISTS (SELECT 1 FROM relation r WHERE (r.person_a = p.id OR r.person_b = p.id) AND r.trust = 'Sí')`).get() as { n: number }).n,
    preservedEvidenceRows: count(db, "person_capability"),
    warnings,
  };
}
