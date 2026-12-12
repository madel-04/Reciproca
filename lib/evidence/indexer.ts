import crypto from "node:crypto";
import { z } from "zod";
import type { Capability } from "../config";
import { tx, type Db } from "../db";
import type { JsonLlm } from "../llm/client";
import { verifyClaims, type Rejection, type VerifiedClaim } from "./verify";

// ---------------------------------------------------------------------------
// Profile sources: the only text a quote may come from
// ---------------------------------------------------------------------------

interface PersonRow {
  id: string;
  area: string;
  role: string | null;
  sector: string | null;
  trajectory: string | null;
  recent_changes: string | null;
  mentoring_topic: string | null;
}
interface JobRow {
  id: string;
  seq: number;
  company_name: string | null;
  area: string | null;
  title: string | null;
  description: string | null;
  start_ym: string | null;
  end_ym: string | null;
}

export interface ProfileSources {
  person: PersonRow;
  jobs: JobRow[];
  /** field -> text */
  sources: Record<string, string>;
}

export function loadProfileSources(db: Db, personId: string): ProfileSources {
  const person = db.prepare(
    "SELECT id, area, role, sector, trajectory, recent_changes, mentoring_topic FROM person WHERE id = ?",
  ).get(personId) as PersonRow | undefined;
  if (!person) throw new Error(`unknown person ${personId}`);
  const jobs = db.prepare(
    "SELECT id, seq, company_name, area, title, description, start_ym, end_ym FROM job WHERE person_id = ? ORDER BY seq",
  ).all(personId) as unknown as JobRow[];

  const sources: Record<string, string> = {};
  const put = (k: string, v: string | null) => { if (v && v.trim()) sources[k] = v; };
  put("role", person.role);
  put("sector", person.sector);
  put("trajectory", person.trajectory);
  put("recent_changes", person.recent_changes);
  put("mentoring_topic", person.mentoring_topic);
  for (const j of jobs) {
    put(`job:${j.id}:title`, j.title);
    put(`job:${j.id}:description`, j.description);
  }
  return { person, jobs, sources };
}

/** The area a piece of evidence belongs to: the job's area for job fields, else the person's area. */
export function evidenceArea(sourceField: string, personArea: string, jobAreas: ReadonlyMap<string, string | null>): string {
  const m = /^job:([^:]+):/.exec(sourceField);
  if (m) return jobAreas.get(m[1]) ?? personArea;
  return personArea;
}

// ---------------------------------------------------------------------------
// Prompt
// ---------------------------------------------------------------------------

export function extractionSchema(capabilityIds: string[]) {
  return z.object({
    claims: z.array(
      z.object({
        capability_id: z.enum(capabilityIds as [string, ...string[]]),
        evidence_quote: z.string(),
        source_field: z.string(),
        strength: z.enum(["strong", "medium", "weak"]),
      }),
    ),
  });
}

/** Stable system prompt (cached across all 200 calls). */
export function extractionSystemPrompt(caps: Capability[]): string {
  const taxonomy = caps.map((c) => `- ${c.id} — ${c.name}: ${c.definition}`).join("\n");
  return `You index professional evidence for a people-matching engine. You read one person's profile and list which capabilities from a fixed taxonomy their own work demonstrates, each backed by a verbatim quote.

Capability taxonomy (use only these ids):
${taxonomy}

Rules:
1. Only capabilities the person has exercised in their own work or studies. Wishes, goals and plans ("quiere aprender", "busca") are not evidence.
2. evidence_quote is copied character for character from the text of exactly one field: one contiguous span, in the original language, at least 3 words and ideally under 30. Exception: the current role or a job title may be quoted, but only whole. No ellipses, no paraphrase, no translation, no added punctuation. Code checks every quote against the profile and discards any that is not an exact substring.
3. source_field is the name attribute of the field the quote comes from.
4. strength: "strong" = a concrete result or clear ownership ("lideró", "redujo", "puso en marcha", "creó"); "medium" = a clear role in the activity; "weak" = only mentioned or implied.
5. Fields marked as an employer description describe the company, not the person: use them at most as "weak".
6. A job title alone supports at most "medium".
7. One capability per claim. The same quote may support several capabilities as separate claims. Do not repeat a capability with a weaker quote when a stronger one exists, but you may give up to two quotes for one capability when they show different experiences.
8. Prefer fewer, solid claims over many vague ones. Typically 2 to 8. Return an empty list if nothing qualifies.`;
}

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");

export function extractionUserPrompt(p: ProfileSources): string {
  const lines: string[] = [`Profile ${p.person.id} (current area: ${p.person.area})`, ""];
  const field = (name: string, note?: string) => {
    const text = p.sources[name];
    if (!text) return;
    lines.push(`<field name="${name}"${note ? ` note="${esc(note)}"` : ""}>${esc(text)}</field>`);
  };
  field("role", "current role");
  field("sector", "current sector");
  field("trajectory", "career summary");
  field("recent_changes", "changes in the last two years");
  field("mentoring_topic", "what they say they could mentor others in");
  for (const j of p.jobs) {
    const when = `${j.start_ym ?? "?"} – ${j.end_ym ?? "actual"}`;
    field(`job:${j.id}:title`, `job title at ${j.company_name ?? "self-employed"} (${j.area ?? "?"}, ${when})`);
    field(`job:${j.id}:description`, `employer description, not the person`);
  }
  return lines.join("\n");
}

// ---------------------------------------------------------------------------
// Indexing one person
// ---------------------------------------------------------------------------

export interface PersonIndexResult {
  personId: string;
  claimsTotal: number;
  verified: VerifiedClaim[];
  rejected: Rejection[];
  usage: { input: number; output: number; cacheRead: number };
}

export async function indexPerson(
  db: Db,
  llm: JsonLlm,
  personId: string,
  caps: Capability[],
  now: string = new Date().toISOString(),
): Promise<PersonIndexResult> {
  const profile = loadProfileSources(db, personId);
  const ids = caps.map((c) => c.id);
  const res = await llm.generate({
    system: extractionSystemPrompt(caps),
    user: extractionUserPrompt(profile),
    schema: extractionSchema(ids),
    label: `evidence ${personId}`,
  });
  const claims = res.data.claims;
  const { verified, rejected } = verifyClaims(claims, { capabilityIds: new Set(ids), sources: profile.sources });

  tx(db, () => {
    db.prepare("DELETE FROM person_capability WHERE person_id = ?").run(personId);
    const ins = db.prepare(`
      INSERT INTO person_capability (id, person_id, capability_id, evidence_quote, source_field, strength, verified, model, created_at)
      VALUES (?, ?, ?, ?, ?, ?, 1, ?, ?)`);
    for (const v of verified) {
      ins.run(crypto.randomUUID(), personId, v.capability_id, v.evidence_quote, v.source_field, v.strength, res.model, now);
    }
    db.prepare(`
      INSERT INTO evidence_run (person_id, status, claims_total, claims_verified, rejections_json, model, processed_at)
      VALUES (?, 'done', ?, ?, ?, ?, ?)
      ON CONFLICT(person_id) DO UPDATE SET status='done', claims_total=excluded.claims_total,
        claims_verified=excluded.claims_verified, rejections_json=excluded.rejections_json,
        model=excluded.model, processed_at=excluded.processed_at`).run(
      personId, claims.length, verified.length,
      JSON.stringify({
        rejected,
        source_corrected: verified.filter((v) => v.sourceCorrected).length,
        strength_capped: verified.filter((v) => v.strengthCapped).length,
        usage: res.usage,
      }),
      res.model, now,
    );
  });
  return { personId, claimsTotal: claims.length, verified, rejected, usage: res.usage };
}

export function markFailed(db: Db, personId: string, error: string, now: string = new Date().toISOString()): void {
  db.prepare(`
    INSERT INTO evidence_run (person_id, status, claims_total, claims_verified, rejections_json, processed_at)
    VALUES (?, 'failed', 0, 0, ?, ?)
    ON CONFLICT(person_id) DO UPDATE SET status='failed', rejections_json=excluded.rejections_json, processed_at=excluded.processed_at`,
  ).run(personId, JSON.stringify({ error }), now);
}

/** Opted-in people without a successful run (or everyone, with force). */
export function pendingPeople(db: Db, opts: { force?: boolean; only?: string[] } = {}): string[] {
  const rows = db.prepare(`
    SELECT p.id FROM person p
    LEFT JOIN evidence_run r ON r.person_id = p.id
    WHERE p.opt_in = 1 AND (? = 1 OR r.status IS NULL OR r.status <> 'done')
    ORDER BY p.id`).all(opts.force ? 1 : 0) as { id: string }[];
  const ids = rows.map((r) => r.id);
  return opts.only?.length ? ids.filter((id) => opts.only!.includes(id)) : ids;
}

// ---------------------------------------------------------------------------
// Mapping evidence: capability x area
// ---------------------------------------------------------------------------

/**
 * Recomputes capability_industry.evidence_count = number of distinct opted-in people
 * with verified evidence for the capability in that area. Areas found in the evidence
 * but absent from the YAML seeds are added as non-seed rows (prior_weight 0).
 */
export function recomputeEvidenceCounts(db: Db): void {
  const jobAreas = new Map(
    (db.prepare("SELECT id, area FROM job").all() as { id: string; area: string | null }[]).map((j) => [j.id, j.area]),
  );
  const rows = db.prepare(`
    SELECT pc.person_id, pc.capability_id, pc.source_field, p.area
    FROM person_capability pc JOIN person p ON p.id = pc.person_id
    WHERE pc.verified = 1 AND p.opt_in = 1`).all() as { person_id: string; capability_id: string; source_field: string; area: string }[];

  const people = new Map<string, Set<string>>();
  for (const r of rows) {
    const key = `${r.capability_id}|${evidenceArea(r.source_field, r.area, jobAreas)}`;
    if (!people.has(key)) people.set(key, new Set());
    people.get(key)!.add(r.person_id);
  }

  tx(db, () => {
    db.exec("UPDATE capability_industry SET evidence_count = 0");
    const up = db.prepare(`
      INSERT INTO capability_industry (capability_id, area, prior_weight, evidence_count, is_seed)
      VALUES (?, ?, 0, ?, 0)
      ON CONFLICT(capability_id, area) DO UPDATE SET evidence_count = excluded.evidence_count`);
    for (const [key, set] of people) {
      const [cap, area] = key.split("|");
      up.run(cap, area, set.size);
    }
    db.exec("DELETE FROM capability_industry WHERE is_seed = 0 AND evidence_count = 0");
  });
}
