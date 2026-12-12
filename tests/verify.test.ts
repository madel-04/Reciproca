import { describe, expect, it } from "vitest";
import { normalizeWs, quoteCandidates, verifyClaims, type RawClaim } from "@/lib/evidence/verify";

const sources = {
  trajectory: "Fue periodista en prensa local.\n  Después   lideró la retención de clientes en una operadora de telecomunicaciones.",
  role: "Jefa de proyectos",
  "job:R1-1:description": "Operadora de telecomunicaciones con programa de fidelización de clientes",
};
const capabilityIds = new Set(["user_retention", "content_communication", "project_management"]);
const claim = (over: Partial<RawClaim>): RawClaim => ({
  capability_id: "user_retention",
  evidence_quote: "lideró la retención de clientes",
  source_field: "trajectory",
  strength: "strong",
  ...over,
});
const run = (claims: RawClaim[]) => verifyClaims(claims, { capabilityIds, sources });

describe("normalizeWs", () => {
  it("collapses newlines, tabs, NBSP and repeated spaces", () => {
    expect(normalizeWs("  a\n\t b  c  ")).toBe("a b c");
  });
});

describe("verifyClaims", () => {
  it("accepts an exact substring", () => {
    const r = run([claim({})]);
    expect(r.verified).toHaveLength(1);
    expect(r.rejected).toHaveLength(0);
    expect(r.verified[0].sourceCorrected).toBe(false);
  });

  it("accepts a quote whose whitespace differs from the source", () => {
    const r = run([claim({ evidence_quote: "Después lideró   la\nretención" })]);
    expect(r.verified).toHaveLength(1);
    expect(r.verified[0].evidence_quote).toBe("Después lideró la retención");
  });

  it("rejects a paraphrase", () => {
    const r = run([claim({ evidence_quote: "redujo la pérdida de clientes en telecomunicaciones" })]);
    expect(r.verified).toHaveLength(0);
    expect(r.rejected[0].reason).toBe("not_found");
  });

  it("does not fold case or accents", () => {
    expect(run([claim({ evidence_quote: "Lideró la retención de clientes" })]).rejected[0].reason).toBe("not_found");
    expect(run([claim({ evidence_quote: "lidero la retencion de clientes" })]).rejected[0].reason).toBe("not_found");
  });

  it("rejects an ellipsis that skips text", () => {
    expect(run([claim({ evidence_quote: "Fue periodista … telecomunicaciones" })]).rejected[0].reason).toBe("not_found");
  });

  it("strips wrapping quotation marks and a trailing period the model added", () => {
    const r = run([claim({ evidence_quote: "«lideró la retención de clientes.»" })]);
    expect(r.verified[0].evidence_quote).toBe("lideró la retención de clientes");
  });

  it("corrects the source field when the quote is found elsewhere in the same profile", () => {
    const r = run([claim({ source_field: "role" })]);
    expect(r.verified[0].source_field).toBe("trajectory");
    expect(r.verified[0].sourceCorrected).toBe(true);
  });

  it("rejects quotes that only exist in another person's profile (not in sources)", () => {
    expect(run([claim({ evidence_quote: "redujo el abandono de pacientes" })]).rejected[0].reason).toBe("not_found");
  });

  it("rejects unknown capabilities, empty and too-short quotes, duplicates", () => {
    const r = run([
      claim({ capability_id: "time_travel" }),
      claim({ evidence_quote: "   " }),
      claim({ evidence_quote: "retención" }),
      claim({}),
      claim({}),
    ]);
    expect(r.rejected.map((x) => x.reason)).toEqual(["unknown_capability", "empty_quote", "too_short", "duplicate"]);
    expect(r.verified).toHaveLength(1);
  });

  it("accepts a short job title or role only when quoted whole", () => {
    const titled = { ...sources, "job:R1-2:title": "Periodista" };
    const v = (q: string, f: string) => verifyClaims([claim({ capability_id: "content_communication", evidence_quote: q, source_field: f, strength: "medium" })], { capabilityIds, sources: titled });
    expect(v("Periodista", "job:R1-2:title").verified).toHaveLength(1);
    expect(v("Jefa de proyectos", "role").verified).toHaveLength(1);
    expect(v("proyectos", "role").rejected[0].reason).toBe("too_short");
    expect(v("periodista en", "trajectory").rejected[0].reason).toBe("too_short");
  });

  it("caps evidence from an employer description to weak", () => {
    const r = run([claim({ evidence_quote: "programa de fidelización de clientes", source_field: "job:R1-1:description", strength: "strong" })]);
    expect(r.verified[0].strength).toBe("weak");
    expect(r.verified[0].strengthCapped).toBe(true);
  });

  it("the same quote may support two different capabilities", () => {
    const r = run([claim({}), claim({ capability_id: "content_communication" })]);
    expect(r.verified).toHaveLength(2);
  });
});

describe("quoteCandidates", () => {
  it("never returns an empty candidate", () => {
    expect(quoteCandidates("«»")).toEqual(["«»"]);
    expect(quoteCandidates("")).toEqual([]);
  });
});
