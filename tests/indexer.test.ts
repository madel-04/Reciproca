import path from "node:path";
import { describe, expect, it } from "vitest";
import type { z } from "zod";
import { loadAreas, loadCapabilities, PROJECT_ROOT } from "@/lib/config";
import { openDb } from "@/lib/db";
import {
  evidenceArea, extractionUserPrompt, indexPerson, loadProfileSources, markFailed, pendingPeople,
  recomputeEvidenceCounts,
} from "@/lib/evidence/indexer";
import { buildEvidenceReport } from "@/lib/evidence/report";
import { runImport } from "@/lib/import/importer";
import type { JsonLlm, JsonRequest, JsonResponse } from "@/lib/llm/client";

const caps = loadCapabilities();

function freshDb() {
  const db = openDb(":memory:");
  runImport(db, { csvDir: path.join(PROJECT_ROOT, "data", "kit_hackathon_networking", "csv"), areas: loadAreas(), capabilities: caps, defaultOptIn: true });
  return db;
}

/** Fake LLM: returns canned claims per person id found in the user prompt. */
class FakeLlm implements JsonLlm {
  calls: string[] = [];
  constructor(private answers: Record<string, unknown>) {}
  async generate<S extends z.ZodType>(req: JsonRequest<S>): Promise<JsonResponse<z.infer<S>>> {
    const id = /Profile (R\d+)/.exec(req.user)![1];
    this.calls.push(id);
    if (!(id in this.answers)) throw new Error("boom");
    return { data: req.schema.parse(this.answers[id]), model: "fake", usage: { input: 10, output: 5, cacheRead: 0 } };
  }
}

describe("profile sources", () => {
  it("include role, trajectory, mentoring topic and job fields; the prompt marks employer descriptions", () => {
    const db = freshDb();
    const p = loadProfileSources(db, "R004");
    expect(Object.keys(p.sources)).toEqual(expect.arrayContaining(["role", "trajectory", "mentoring_topic", "job:R004-1:title", "job:R004-1:description"]));
    const prompt = extractionUserPrompt(p);
    expect(prompt).toContain('name="job:R004-1:description" note="employer description, not the person"');
    expect(prompt).toContain("Desarrollador backend Java");
  });

  it("evidence area: job fields use the job's area, the rest the person's area", () => {
    const jobAreas = new Map([["R004-1", "Cultura, medios y diseño"]]);
    expect(evidenceArea("job:R004-1:title", "Tecnología", jobAreas)).toBe("Cultura, medios y diseño");
    expect(evidenceArea("trajectory", "Tecnología", jobAreas)).toBe("Tecnología");
  });
});

describe("indexPerson", () => {
  it("stores only verified claims and logs rejections", async () => {
    const db = freshDb();
    const llm = new FakeLlm({
      R004: {
        claims: [
          { capability_id: "content_communication", evidence_quote: "Fue periodista en prensa local", source_field: "trajectory", strength: "medium" },
          { capability_id: "user_retention", evidence_quote: "redujo la pérdida de clientes un 30%", source_field: "trajectory", strength: "strong" },
          { capability_id: "career_change", evidence_quote: "mientras se reciclaba", source_field: "trajectory", strength: "medium" },
        ],
      },
    });
    const r = await indexPerson(db, llm, "R004", caps);
    expect(r.claimsTotal).toBe(3);
    expect(r.verified.map((v) => v.capability_id).sort()).toEqual(["career_change", "content_communication"]);
    expect(r.rejected).toEqual([expect.objectContaining({ capability_id: "user_retention", reason: "not_found" })]);

    const rows = db.prepare("SELECT capability_id, verified FROM person_capability WHERE person_id = 'R004'").all() as { verified: number }[];
    expect(rows).toHaveLength(2);
    expect(rows.every((x) => x.verified === 1)).toBe(true);

    // Every stored quote is a substring of the person's own profile.
    const p = loadProfileSources(db, "R004");
    const all = Object.values(p.sources).join(" \n ").replace(/\s+/g, " ");
    for (const q of db.prepare("SELECT evidence_quote FROM person_capability").all() as { evidence_quote: string }[]) {
      expect(all).toContain(q.evidence_quote);
    }
  });

  it("re-indexing a person replaces their previous evidence", async () => {
    const db = freshDb();
    const answer = { claims: [{ capability_id: "content_communication", evidence_quote: "Fue periodista en prensa local", source_field: "trajectory", strength: "medium" }] };
    const llm = new FakeLlm({ R004: answer });
    await indexPerson(db, llm, "R004", caps);
    await indexPerson(db, llm, "R004", caps);
    expect((db.prepare("SELECT COUNT(*) n FROM person_capability").get() as { n: number }).n).toBe(1);
  });
});

describe("resumability", () => {
  it("skips done people, retries failed ones, and honours opt-out", async () => {
    const db = freshDb();
    const llm = new FakeLlm({ R001: { claims: [] } });
    await indexPerson(db, llm, "R001", caps);
    markFailed(db, "R002", "boom");
    db.prepare("UPDATE person SET opt_in = 0 WHERE id = 'R003'").run();

    const pending = pendingPeople(db);
    expect(pending).not.toContain("R001");
    expect(pending).toContain("R002");
    expect(pending).not.toContain("R003");
    expect(pending).toHaveLength(198); // 200 − R001 (done) − R003 (opted out); R002 failed so it stays pending
    expect(pendingPeople(db, { force: true })).toContain("R001");
  });
});

describe("evidence counts", () => {
  it("counts distinct people per capability and area, adds discovered areas, never counts opted-out people", async () => {
    const db = freshDb();
    // R004 is in Tecnología but the quote comes from trajectory -> Tecnología.
    const llm = new FakeLlm({
      R004: { claims: [{ capability_id: "content_communication", evidence_quote: "Fue periodista en prensa local", source_field: "trajectory", strength: "medium" }] },
    });
    await indexPerson(db, llm, "R004", caps);
    recomputeEvidenceCounts(db);
    const row = db.prepare("SELECT evidence_count, is_seed, prior_weight FROM capability_industry WHERE capability_id = 'content_communication' AND area = 'Tecnología'").get() as { evidence_count: number; is_seed: number; prior_weight: number };
    expect(row).toEqual({ evidence_count: 1, is_seed: 0, prior_weight: 0 });

    const seed = db.prepare("SELECT evidence_count FROM capability_industry WHERE capability_id = 'content_communication' AND area = 'Cultura, medios y diseño'").get() as { evidence_count: number };
    expect(seed.evidence_count).toBe(0);

    db.prepare("UPDATE person SET opt_in = 0 WHERE id = 'R004'").run();
    recomputeEvidenceCounts(db);
    expect(db.prepare("SELECT 1 FROM capability_industry WHERE capability_id = 'content_communication' AND area = 'Tecnología'").get()).toBeUndefined();
  });

  it("report aggregates claims, rejections and failures", async () => {
    const db = freshDb();
    const llm = new FakeLlm({
      R004: { claims: [
        { capability_id: "content_communication", evidence_quote: "Fue periodista en prensa local", source_field: "trajectory", strength: "medium" },
        { capability_id: "pricing", evidence_quote: "fijó los precios", source_field: "trajectory", strength: "strong" },
      ] },
    });
    await indexPerson(db, llm, "R004", caps);
    markFailed(db, "R005", "timeout");
    const r = buildEvidenceReport(db);
    expect(r.claims).toMatchObject({ total: 2, verified: 1, rejected: 1, byReason: { not_found: 1 } });
    expect(r.people).toMatchObject({ done: 1, failed: 1, pending: 199 });
    expect(r.failures[0]).toEqual({ person: "R005", error: "timeout" });
  });
});
