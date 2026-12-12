import type { Db } from "../db";

export interface EvidenceReport {
  people: { optedIn: number; done: number; failed: number; pending: number };
  claims: { total: number; verified: number; rejected: number; byReason: Record<string, number>; sourceCorrected: number; strengthCapped: number };
  strength: Record<string, number>;
  usage: { input: number; output: number; cacheRead: number };
  perCapability: { id: string; name: string; people: number; claims: number; areas: [string, number][] }[];
  seedsWithoutEvidence: number;
  seedsTotal: number;
  discoveredMappings: { capability: string; area: string; people: number }[];
  failures: { person: string; error: string }[];
}

export function buildEvidenceReport(db: Db): EvidenceReport {
  const one = <T>(sql: string, ...p: (string | number)[]) => db.prepare(sql).get(...p) as T;
  const optedIn = one<{ n: number }>("SELECT COUNT(*) n FROM person WHERE opt_in = 1").n;
  const runs = db.prepare("SELECT person_id, status, claims_total, claims_verified, rejections_json FROM evidence_run").all() as {
    person_id: string; status: string; claims_total: number; claims_verified: number; rejections_json: string | null;
  }[];

  const byReason: Record<string, number> = {};
  const usage = { input: 0, output: 0, cacheRead: 0 };
  let sourceCorrected = 0, strengthCapped = 0, total = 0, verified = 0;
  const failures: { person: string; error: string }[] = [];
  for (const r of runs) {
    const j = r.rejections_json ? JSON.parse(r.rejections_json) : {};
    if (r.status === "failed") { failures.push({ person: r.person_id, error: String(j.error ?? "") }); continue; }
    total += r.claims_total;
    verified += r.claims_verified;
    for (const rej of j.rejected ?? []) byReason[rej.reason] = (byReason[rej.reason] ?? 0) + 1;
    sourceCorrected += j.source_corrected ?? 0;
    strengthCapped += j.strength_capped ?? 0;
    usage.input += j.usage?.input ?? 0;
    usage.output += j.usage?.output ?? 0;
    usage.cacheRead += j.usage?.cacheRead ?? 0;
  }
  const done = runs.filter((r) => r.status === "done").length;

  const strength = Object.fromEntries(
    (db.prepare("SELECT strength k, COUNT(*) n FROM person_capability GROUP BY strength").all() as { k: string; n: number }[]).map((r) => [r.k, r.n]),
  );

  const caps = db.prepare(`
    SELECT c.id, c.name,
      (SELECT COUNT(DISTINCT person_id) FROM person_capability pc WHERE pc.capability_id = c.id) AS people,
      (SELECT COUNT(*) FROM person_capability pc WHERE pc.capability_id = c.id) AS claims
    FROM capability c ORDER BY people DESC, c.id`).all() as { id: string; name: string; people: number; claims: number }[];
  const areaRows = db.prepare(
    "SELECT capability_id, area, evidence_count FROM capability_industry WHERE evidence_count > 0 ORDER BY evidence_count DESC, area",
  ).all() as { capability_id: string; area: string; evidence_count: number }[];
  const perCapability = caps.map((c) => ({
    ...c,
    areas: areaRows.filter((a) => a.capability_id === c.id).map((a) => [a.area, a.evidence_count] as [string, number]),
  }));

  return {
    people: { optedIn, done, failed: failures.length, pending: optedIn - done },
    claims: { total, verified, rejected: total - verified, byReason, sourceCorrected, strengthCapped },
    strength,
    usage,
    perCapability,
    seedsTotal: one<{ n: number }>("SELECT COUNT(*) n FROM capability_industry WHERE is_seed = 1").n,
    seedsWithoutEvidence: one<{ n: number }>("SELECT COUNT(*) n FROM capability_industry WHERE is_seed = 1 AND evidence_count = 0").n,
    discoveredMappings: (db.prepare(
      "SELECT capability_id capability, area, evidence_count people FROM capability_industry WHERE is_seed = 0 AND evidence_count > 0 ORDER BY evidence_count DESC LIMIT 15",
    ).all() as { capability: string; area: string; people: number }[]),
    failures,
  };
}

export function formatEvidenceReport(r: EvidenceReport): string {
  const pct = (a: number, b: number) => (b === 0 ? "0" : ((100 * a) / b).toFixed(0));
  const reasons = Object.entries(r.claims.byReason).sort((a, b) => b[1] - a[1]);
  const lines = [
    "",
    "Evidence index report",
    "──────────────────────────────────────────────────────────────",
    `  People    ${r.people.done} de ${r.people.optedIn} indexed · ${r.people.failed} failed · ${r.people.pending} pending`,
    `  Claims    ${r.claims.total} proposed by the LLM → ${r.claims.verified} verified (${pct(r.claims.verified, r.claims.total)}%) · ${r.claims.rejected} rejected`,
    ...(reasons.length ? ["  Rejected because", ...reasons.map(([k, n]) => `    ${k.padEnd(20)} ${n}`)] : []),
    `  Kept but adjusted: ${r.claims.sourceCorrected} source field corrected · ${r.claims.strengthCapped} strength capped to weak (employer description)`,
    `  Strength  strong ${r.strength.strong ?? 0} · medium ${r.strength.medium ?? 0} · weak ${r.strength.weak ?? 0}`,
    `  Tokens    input ${r.usage.input} · cached ${r.usage.cacheRead} · output ${r.usage.output}`,
    "",
    "  Capability                         people  claims  top areas (people)",
  ];
  for (const c of r.perCapability) {
    const areas = c.areas.slice(0, 3).map(([a, n]) => `${a} ${n}`).join(" · ");
    lines.push(`    ${c.id.padEnd(30)} ${String(c.people).padStart(6)}  ${String(c.claims).padStart(6)}  ${areas}`);
  }
  lines.push(
    "",
    `  Seed hypotheses with zero evidence: ${r.seedsWithoutEvidence} de ${r.seedsTotal} (never used to recommend)`,
    `  Mappings found in the evidence but not seeded (top ${r.discoveredMappings.length}):`,
    ...r.discoveredMappings.map((m) => `    ${m.capability} → ${m.area}: ${m.people}`),
  );
  if (r.failures.length) lines.push("", "  Failures", ...r.failures.slice(0, 10).map((f) => `    ${f.person}: ${f.error.slice(0, 120)}`));
  return lines.join("\n");
}
