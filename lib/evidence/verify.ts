/**
 * Evidence verification. Rule: a quote is valid only if it is an exact substring of
 * the person's stored profile text after whitespace normalization. Nothing else is
 * forgiven: no case folding, no accent folding, no paraphrase.
 */

export type Strength = "strong" | "medium" | "weak";

export interface RawClaim {
  capability_id: string;
  evidence_quote: string;
  source_field: string;
  strength: Strength;
}

export interface VerifiedClaim extends RawClaim {
  /** True when the quote was found in a different field than the LLM said. */
  sourceCorrected: boolean;
  /** True when strength was lowered because the source cannot support more. */
  strengthCapped: boolean;
}

export type RejectionReason =
  | "unknown_capability"
  | "empty_quote"
  | "too_short"
  | "not_found"
  | "duplicate";

export interface Rejection {
  capability_id: string;
  evidence_quote: string;
  source_field: string;
  reason: RejectionReason;
}

/** Collapses every run of whitespace (incl. NBSP and newlines) to one space and trims. */
export function normalizeWs(s: string): string {
  return s.replace(/[\s   ]+/g, " ").trim();
}

export function wordCount(s: string): number {
  const t = normalizeWs(s);
  return t === "" ? 0 : t.split(" ").length;
}

const WRAPPING_QUOTES = /^["'“”«»‘’]+|["'“”«»‘’]+$/g;
const TRAILING_PUNCT = /[.,;:]+$/;

/**
 * Candidate spellings of the quote that are still verbatim: the quote as given, without
 * wrapping quotation marks the model may add, and without a trailing period. The stored
 * quote is always the candidate actually found in the source.
 */
export function quoteCandidates(quote: string): string[] {
  const q = normalizeWs(quote);
  const unwrapped = normalizeWs(q.replace(WRAPPING_QUOTES, ""));
  const noTrail = normalizeWs(unwrapped.replace(TRAILING_PUNCT, ""));
  return [...new Set([q, unwrapped, noTrail])].filter((c) => c !== "");
}

/** Fields whose text describes the employer, not the person: they can only support weak evidence. */
export function isEmployerDescription(field: string): boolean {
  return /^job:[^:]+:description$/.test(field);
}

/** Current role or a job title: short by nature. */
export function isTitleField(field: string): boolean {
  return field === "role" || /^job:[^:]+:title$/.test(field);
}

export interface VerifyOptions {
  capabilityIds: ReadonlySet<string>;
  /** Source field name -> raw text, for this person only. */
  sources: Readonly<Record<string, string>>;
  minWords?: number;
}

export interface VerifyResult {
  verified: VerifiedClaim[];
  rejected: Rejection[];
}

/** Verifies a batch of claims for one person. Pure function. */
export function verifyClaims(claims: RawClaim[], opts: VerifyOptions): VerifyResult {
  const minWords = opts.minWords ?? 3;
  const normalized = Object.fromEntries(Object.entries(opts.sources).map(([k, v]) => [k, normalizeWs(v ?? "")]));
  const verified: VerifiedClaim[] = [];
  const rejected: Rejection[] = [];
  const seen = new Set<string>();

  const reject = (c: RawClaim, reason: RejectionReason) =>
    rejected.push({ capability_id: c.capability_id, evidence_quote: c.evidence_quote, source_field: c.source_field, reason });

  for (const c of claims) {
    if (!opts.capabilityIds.has(c.capability_id)) { reject(c, "unknown_capability"); continue; }
    const candidates = quoteCandidates(c.evidence_quote ?? "");
    if (candidates.length === 0) { reject(c, "empty_quote"); continue; }

    // Prefer the field the model named; otherwise any field of this person's profile.
    let found: { field: string; quote: string } | undefined;
    const fieldOrder = [c.source_field, ...Object.keys(normalized).filter((f) => f !== c.source_field)];
    outer: for (const field of fieldOrder) {
      const text = normalized[field];
      if (!text) continue;
      for (const q of candidates) {
        if (text.includes(q)) { found = { field, quote: q }; break outer; }
      }
    }
    if (!found) { reject(c, "not_found"); continue; }
    // Short fields (current role, job titles) are accepted when quoted whole; elsewhere a
    // quote needs minWords so that a lone keyword cannot count as evidence.
    const wholeTitle = isTitleField(found.field) && found.quote === normalized[found.field];
    if (!wholeTitle && wordCount(found.quote) < minWords) { reject(c, "too_short"); continue; }

    const key = `${c.capability_id}|${found.quote}`;
    if (seen.has(key)) { reject(c, "duplicate"); continue; }
    seen.add(key);

    const capped = isEmployerDescription(found.field) && c.strength !== "weak";
    verified.push({
      capability_id: c.capability_id,
      evidence_quote: found.quote,
      source_field: found.field,
      strength: capped ? "weak" : c.strength,
      sourceCorrected: found.field !== c.source_field,
      strengthCapped: capped,
    });
  }
  return { verified, rejected };
}
