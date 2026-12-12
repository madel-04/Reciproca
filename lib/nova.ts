// Nova Recruiter stub. Returns a mock wildcard profile from outside the dataset.
// TODO: replace with a call to the Nova Recruiter MCP server.
import type { Gap, Match } from "./types";

const MOCKS = [
  {
    id: "NOVA-001",
    name: "Inés R.",
    role: "Head of expansion at a boutique hotel group",
    city: "Lisbon",
    area: "Hostelería, turismo y ocio",
    angle: "opened 6 hotels in cities where she knew nobody, and hires through people, not portals",
  },
  {
    id: "NOVA-002",
    name: "Daniel O.",
    role: "Community lead turned operations director",
    city: "Málaga",
    area: "Tecnología",
    angle: "built a local professional community from zero after relocating, then turned it into a job",
  },
  {
    id: "NOVA-003",
    name: "Marta S.",
    role: "Former nurse, now L&D manager at a hospital group",
    city: "Valencia",
    area: "Salud",
    angle: "moved from clinical work into training and knows how people break into teaching roles",
  },
];

export function getNovaProfile(id: string) {
  return MOCKS.find((m) => m.id === id);
}

/** Most wildcards shown at once. */
export const WILDCARD_LIMIT = 3;

/**
 * What links each profile to a goal. A profile is "related" when at least one of its
 * patterns appears in the goal or gap titles; more distinct hits rank it higher.
 * Text is lowercased with accents removed, so "turismo" and "Turísmo" both hit.
 */
const RELATED: Record<string, RegExp[]> = {
  "NOVA-001": [/hotel/, /touris|turism/, /architect|arquitect/, /expansion/],
  "NOVA-002": [/\blocal\b/, /communit|comunidad/, /relocat|mudar|new city|nueva ciudad/, /conocer gente|meet people/, /from zero|desde cero/],
  "NOVA-003": [/teach|docen|ensen/, /train|formacion/, /nurse|enfermer/, /hospital|clinic/, /health|salud/, /academ|\bfp\b/],
};

/** Shown when nothing is related, so the wildcard slot is never empty (as before). */
const FALLBACK_ID = "NOVA-002";

const plain = (t: string) => t.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

/**
 * Up to WILDCARD_LIMIT wildcards related to the goal, most related first. Deterministic,
 * so the demo is stable. When nothing is related, the one default wildcard.
 */
export async function findWildcards(input: { goal: string; gaps: Gap[]; personaId?: string | null }): Promise<Match[]> {
  const text = plain(`${input.goal} ${input.gaps.map((g) => g.title).join(" ")}`);
  const related = MOCKS.map((m, order) => ({ m, order, hits: (RELATED[m.id] ?? []).filter((re) => re.test(text)).length }))
    .filter((r) => r.hits > 0)
    .sort((a, b) => b.hits - a.hits || a.order - b.order)
    .slice(0, WILDCARD_LIMIT)
    .map((r) => r.m);
  const picks = related.length ? related : MOCKS.filter((m) => m.id === FALLBACK_ID);
  return picks.map(toMatch);
}

function toMatch(pick: (typeof MOCKS)[number]): Match {
  return {
    id: pick.id,
    name: pick.name,
    role: pick.role,
    city: pick.city,
    area: pick.area,
    lens: "wildcard",
    why: `Outside your network entirely: ${pick.angle}.`,
    warmPath: null,
    source: "nova",
    score: null, // outside the dataset: no evidence to score
    giveBack: null, // no survey answers to match an offer against
  };
}
