// Candidate shortlisting per lens: simple keyword overlap, no embeddings.
import { loadData } from "./data";
import { exchangeLine, giveBackFor, MUTUAL_BENEFIT_BONUS, WEAK_OFFERS } from "./give-back";
import { neighbours, warmPath } from "./graph";
import type { Gap, Lens, Profile } from "./types";

const STOP = new Set(
  `a an the and or of to in on for with from at by as is are was be been being it its this that these those
  i me my we our you your they their them he she his her who what how why when where which not no
  de la el los las y o en un una para con por del al se que lo su sus mi mis es
  hace ano anos mes meses desde
  into work try get one also`.split(/\s+/),
);

/** Lowercase, strip accents, drop stop-words, crude stemming. */
export function tokens(text: string): Set<string> {
  const out = new Set<string>();
  for (const raw of text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .split(/[^a-z0-9]+/)) {
    if (raw.length < 3 || STOP.has(raw)) continue;
    const stem = raw.replace(/(ing|ed|es|s)$/, "");
    if (STOP.has(stem)) continue; // "trying" → "try", "años" → "ano"
    out.add(stem);
  }
  return out;
}

function overlap(a: Set<string>, b: Set<string>): number {
  if (!a.size || !b.size) return 0;
  let n = 0;
  for (const t of a) if (b.has(t)) n++;
  return n / Math.sqrt(a.size * b.size);
}

const bag = (...parts: (string | string[] | undefined)[]) =>
  tokens(parts.flat().filter(Boolean).join(" "));

export type Candidate = { profile: Profile; score: number; reasons: string[] };

// Relevance: does this person match what the user is looking for?
const WHO_WEIGHT = 3; // their role / sector / summary vs the people the user wants to meet
const OFFER_WEIGHT = 2; // their can_help_with / mentoring_topic (P22) vs the user's goal and gaps
const GOAL_OFFER_BOOST = 1.25; // × when one of their P22 offers serves one of the user's P10 goals
// Reach only boosts someone who is already relevant (multipliers, never added points).
const WARM_PATH_BOOST = 0.3; // × (1 + 0.3 × path score), at most × 1.3
const SAME_CITY_BOOST = 1.1;
// Other industries (Space): weaker reach, so path/city don't drown out cross-universe problem fit.
const OTHER_WARM_PATH_BOOST = 0.15; // at most × 1.15
const OTHER_SAME_CITY_BOOST = 1.05;
/** Soft downrank when role wording is too similar (Space should feel like another universe). */
function roleSimilarityPenalty(me: Profile | undefined, them: Profile): number {
  if (!me) return 1;
  const sim = overlap(bag(me.role), bag(them.role));
  if (sim <= 0) return 1;
  return 1 - Math.min(0.5, sim); // up to ×0.5 for near-identical roles
}

/**
 * Score every profile for one lens (unsorted, no limit).
 *  - other:   solved the same problem, but in a different area than the user
 *  - been:    lived a similar situation (cambios_recientes / situations_lived / history)
 *  - unusual: made unusual career changes (unusual_path_score, career_pivots)
 *  - comp:    mutual exchange — their P22 covers a gap (esp. skill) and your P22 serves their P10
 * Been / unusual add the shared relevance score (who they are + what they offer), then reach
 * (warm path, same city) multiplies the total. Other industries skips role/sector "who".
 * Complementary skills requires both directions of give-back and skips the shared who/offer add.
 */
type ShortlistOpts = {
  lens: Lens;
  goal: string;
  gaps: Gap[];
  personaId?: string | null;
  exclude?: Set<string>;
  limit?: number;
};

function scoreLens(opts: ShortlistOpts): Candidate[] {
  const { profiles, byId } = loadData();
  const me = opts.personaId ? profiles.get(opts.personaId) : undefined;
  const meRaw = opts.personaId ? byId.get(opts.personaId) : undefined;
  const directContacts = new Set(opts.personaId ? neighbours(opts.personaId).map((e) => e.to) : []);

  // The user's city is scored by SAME_CITY_BOOST, so it must not also count as a shared keyword.
  const cityWords = tokens(me?.city ?? "");
  const withoutCity = (s: Set<string>) => new Set([...s].filter((t) => !cityWords.has(t)));
  const query = withoutCity(bag(opts.goal, opts.gaps.map((g) => `${g.title} ${g.why}`)));
  // Who they want to meet: the goal plus the "people" and "access" gaps (the user's P11, in effect).
  const wantWho = withoutCity(
    bag(opts.goal, opts.gaps.filter((g) => g.type === "people" || g.type === "access").map((g) => `${g.title} ${g.why}`)),
  );
  const mySituation = withoutCity(
    bag(me?.situations_lived, me?.career_pivots, meRaw ? String(meRaw.cambios_recientes ?? "") : ""),
  );

  const out: Candidate[] = [];
  for (const p of profiles.values()) {
    if (p.id === opts.personaId || directContacts.has(p.id) || opts.exclude?.has(p.id)) continue;
    const raw = byId.get(p.id);
    const reasons: string[] = [];
    let score = 0;

    const solved = overlap(query, bag(p.problems_solved, p.transferable_skills, p.can_help_with, p.mentoring_topic));

    const offers = overlap(query, bag(p.can_help_with, p.mentoring_topic));
    const servesMyGoal = giveBackFor(raw, meRaw); // what THEY can offer the user (P22 × P10)
    const giveBack = giveBackFor(meRaw, raw); // what the user can offer them
    const space = opts.lens === "other";
    const comp = opts.lens === "comp";

    if (comp) {
      // Both directions required — this lens is the exchange, not "same story".
      if (!servesMyGoal || !giveBack || !exchangeLine(meRaw, raw)) continue;
      const skillGaps = opts.gaps.filter((g) => g.type === "skill" || g.type === "knowledge");
      const skillQuery = withoutCity(bag(skillGaps.map((g) => `${g.title} ${g.why}`), opts.goal));
      const skillHit = overlap(skillQuery, bag(p.can_help_with, p.mentoring_topic, p.problems_solved, p.transferable_skills));
      // CV / interview offers alone are too common unless they clearly hit a skill/knowledge gap.
      if (WEAK_OFFERS.has(servesMyGoal.offer) && skillHit < 0.08) continue;
      score = 2 + skillHit * 4 + (skillGaps.length ? 0.5 : 0);
      reasons.push("mutual exchange");
      if (skillHit > 0) reasons.push("covers a skill gap");
    } else if (space) {
      if (me && p.area === me.area) continue; // must be a different universe
      // Problem fit only — role/sector "who" is skipped so Space stays cross-bubble.
      score = solved * 3;
      if (solved > 0) reasons.push("solved a similar problem");
      const rolePenalty = roleSimilarityPenalty(me, p);
      if (rolePenalty < 1) {
        score *= rolePenalty;
        reasons.push("similar role (downranked)");
      }
    } else if (opts.lens === "been") {
      const lived = overlap(
        new Set([...query, ...mySituation]),
        bag(p.situations_lived, p.career_pivots, raw ? String(raw.cambios_recientes ?? "") : ""),
      );
      score = lived * 3 + solved;
      if (lived > 0) reasons.push("went through a similar situation");
    } else {
      score = p.unusual_path_score * 0.6 + solved * 2 + (p.career_pivots.length ? 0.3 : 0);
      if (p.unusual_path_score >= 2) reasons.push("unusual career path");
    }

    // Been / unusual: shared relevance (who + offer). Space/comp score above without this add-on.
    if (!space && !comp) {
      const who = overlap(wantWho, bag(p.role, p.sector, p.summary));
      score += who * WHO_WEIGHT + offers * OFFER_WEIGHT;
      if (who > 0) reasons.push("the kind of person you want to meet");
      if (offers > 0) reasons.push("offers help with your gaps");
    }
    // Most people offer CV reviews or interview prep, so this is a multiplier: it boosts
    // someone who already fits and never turns a zero-fit candidate into a match.
    if (!comp && servesMyGoal && score > 0) {
      score *= GOAL_OFFER_BOOST;
      reasons.push("what they offer fits your goals");
    }

    if (me && p.city === me.city) {
      score *= space ? OTHER_SAME_CITY_BOOST : SAME_CITY_BOOST;
      reasons.push("same city");
    }
    if (opts.personaId) {
      const path = warmPath(opts.personaId, p.id);
      if (path) {
        const pathBoost = space ? OTHER_WARM_PATH_BOOST : WARM_PATH_BOOST;
        score *= 1 + pathBoost * path.score;
        reasons.push(`warm path (${path.strength})`);
      }
    }
    // Mutual benefit nudge for other lenses (comp already required both directions).
    if (!comp && giveBack && score > 0) {
      score *= MUTUAL_BENEFIT_BONUS;
      reasons.push("you can offer something");
    }
    if (p.is_recruiter) score *= 0.5; // recruiters are a different product
    if (score > 0) out.push({ profile: p, score, reasons });
  }
  return out;
}

/**
 * Match strength 0–1 per candidate: its score relative to the strongest candidate in the
 * same pool (best = 1). Interim measure until evidence-based scoring replaces the keyword
 * score; computed in code so the order and the graph never depend on Claude.
 */
export function matchStrengths(candidates: Candidate[]): Map<string, number> {
  const best = Math.max(0, ...candidates.map((c) => c.score));
  return new Map(candidates.map((c) => [c.profile.id, best > 0 ? Math.round((c.score / best) * 100) / 100 : 0]));
}

const LENS_ORDER: Lens[] = ["other", "been", "unusual", "comp"];

/**
 * Top `limit` candidates for a lens. Pools are disjoint across lenses: each person is
 * assigned to the lens where they score highest relative to that lens's best score,
 * so parallel lens requests never surface the same person.
 */
export function shortlist(opts: ShortlistOpts): Candidate[] {
  const scored = Object.fromEntries(LENS_ORDER.map((l) => [l, scoreLens({ ...opts, lens: l })])) as Record<Lens, Candidate[]>;
  const best = new Map<string, { lens: Lens; rel: number }>();
  for (const l of LENS_ORDER) {
    const max = Math.max(0, ...scored[l].map((c) => c.score)) || 1;
    for (const c of scored[l]) {
      const rel = c.score / max;
      const cur = best.get(c.profile.id);
      if (!cur || rel > cur.rel) best.set(c.profile.id, { lens: l, rel });
    }
  }
  return scored[opts.lens]
    .filter((c) => best.get(c.profile.id)?.lens === opts.lens)
    .sort((a, b) => b.score - a.score)
    .slice(0, opts.limit ?? 15);
}
