// Wildcards: people from outside the dataset, found through Nova.
//
// Live: when NOVA_MCP_URL and a token are set (see lib/nova-mcp.ts), Nova's search
// agent turns the goal and gaps into search criteria, Nova runs the search, and the
// best-fitting people (Nova's own ranking, never Claude's) become the wildcards.
// Mock: when Nova is not configured, fails, or takes longer than NOVA_TIMEOUT_MS,
// the three built-in profiles below are used, picked by topic as before.
import fs from "node:fs";
import path from "node:path";
import { cached } from "./cache";
import { NovaMcp, novaConfigured } from "./nova-mcp";
import type { Gap, Match } from "./types";

export type NovaProfile = {
  id: string;
  name: string;
  role: string;
  city: string;
  area: string;
  /** Completes "They …" in intro prompts. */
  angle: string;
  /** Nova's fit for the search, 0-100 (live profiles only). */
  match?: number;
  company?: string;
};

const MOCKS: NovaProfile[] = [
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

/** Most wildcards shown at once. */
export const WILDCARD_LIMIT = 3;
/** Live results below this Nova fit are not shown. */
export const MIN_NOVA_MATCH = 60;

// ---------- Live profiles (kept so intros can find them, also after a restart) ----------

const storeDir = () => process.env.NOVA_CACHE_DIR ?? path.join(process.cwd(), "data", "cache", "nova");
const g = globalThis as typeof globalThis & { __novaProfiles?: Map<string, NovaProfile> };
const live = (g.__novaProfiles ??= new Map());
const fileOf = (id: string) => path.join(storeDir(), "profiles", `${id.replace(/[^a-zA-Z0-9_-]/g, "_")}.json`);

function remember(p: NovaProfile) {
  live.set(p.id, p);
  try {
    fs.mkdirSync(path.dirname(fileOf(p.id)), { recursive: true });
    fs.writeFileSync(fileOf(p.id), JSON.stringify(p));
  } catch {
    /* memory copy is enough for this run */
  }
}

export function getNovaProfile(id: string): NovaProfile | undefined {
  const mock = MOCKS.find((m) => m.id === id);
  if (mock) return mock;
  if (live.has(id)) return live.get(id);
  try {
    const p = JSON.parse(fs.readFileSync(fileOf(id), "utf8")) as NovaProfile;
    live.set(id, p);
    return p;
  } catch {
    return undefined;
  }
}

// ---------- Mapping Nova results ----------

/** A search result row as search_execute returns it (only the fields we use). */
export type NovaResult = {
  profileId: string;
  fullName?: string;
  title?: string | null;
  headline?: string | null;
  location?: string | null;
  matchPercentage?: number | null;
  blacklist?: unknown;
  latestExperience?: { title?: string | null; company?: string | null; isCurrent?: boolean } | null;
};

/** "Estela Zamora Ruiz" → "Estela Z." (first name and last initial, like the dataset). */
export function shortName(full: string | undefined): string {
  const parts = (full ?? "").trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return "Nova profile";
  if (parts.length === 1) return parts[0];
  const last = parts[1].replace(/\.$/, "");
  return `${parts[0]} ${last[0].toUpperCase()}.`;
}

export function toNovaProfile(r: NovaResult): NovaProfile {
  const clean = (s: string | null | undefined) => s?.replace(/\s+/g, " ").trim() || undefined;
  const role = clean(r.latestExperience?.title) ?? clean(r.title) ?? clean(r.headline) ?? "Professional";
  const company = clean(r.latestExperience?.company);
  return {
    id: `nova:${r.profileId}`,
    name: shortName(r.fullName),
    role: company ? `${role} at ${company}` : role,
    city: clean(r.location) ?? "",
    area: "",
    angle: company ? `work as ${role} at ${company}` : `work as ${role}`,
    match: r.matchPercentage ?? undefined,
    company,
  };
}

/** Nova's order, without blacklisted people or weak fits, up to WILDCARD_LIMIT. */
export function pickLive(rows: NovaResult[]): NovaProfile[] {
  return rows
    .filter((r) => r.profileId && !r.blacklist && (r.matchPercentage ?? 0) >= MIN_NOVA_MATCH)
    .slice(0, WILDCARD_LIMIT)
    .map(toNovaProfile);
}

/**
 * The search agent's criteria in the shape search_update accepts: no searchName,
 * locations as { value } objects, and the required sections present.
 */
export function normalizeCriteria(c: Record<string, unknown>): Record<string, unknown> {
  const general = { ...((c.general as Record<string, unknown>) ?? {}) };
  delete general.searchName;
  if (Array.isArray(general.locations)) {
    general.locations = general.locations.map((l) => (typeof l === "string" ? { value: l } : l));
  }
  return {
    ...c,
    general,
    roles: c.roles ?? {},
    companies: c.companies ?? {},
    languages: c.languages ?? {},
    educations: c.educations ?? {},
  };
}

/** What Nova's search agent is asked for: the goal plus the gaps the user picked. */
export function novaQuery(goal: string, gaps: Gap[]): string {
  const titles = gaps.map((x) => x.title).filter(Boolean);
  return [goal.trim(), titles.length ? `They could help with: ${titles.join("; ")}.` : ""].filter(Boolean).join("\n").slice(0, 1200);
}

async function searchNova(goal: string, gaps: Gap[]): Promise<NovaProfile[]> {
  const nova = new NovaMcp(process.env.NOVA_MCP_URL, AbortSignal.timeout(60_000));
  await nova.connect();
  const agent = await nova.call<{ searchId: number; criteria: Record<string, unknown> }>("agent_search_criteria", {
    message: novaQuery(goal, gaps),
  });
  try {
    await nova.call("search_update", {
      searchId: agent.searchId,
      title: "Talent Universe wildcard",
      searchCriteria: normalizeCriteria(agent.criteria),
    });
    const run = await nova.call<{ data?: NovaResult[] }>("search_execute", { searchId: agent.searchId, limit: 10 });
    return pickLive(run.data ?? []);
  } finally {
    // Keep the recruiter's search list clean. Wait for it (with its own short limit, so it
    // also runs when the search itself timed out); the results are already in hand.
    nova.signal = AbortSignal.timeout(10_000);
    await nova.call("search_delete", { searchId: agent.searchId }).catch(() => {});
  }
}

function liveMatch(p: NovaProfile): Match {
  const where = [p.role, p.city].filter(Boolean).join(", ");
  return {
    id: p.id,
    name: p.name,
    role: p.role,
    city: p.city,
    area: p.area,
    lens: "wildcard",
    why: `Found by Nova outside your network: ${where}.${p.match != null ? ` Nova fit for your goal: ${p.match}%.` : ""}`,
    warmPath: null,
    source: "nova",
    score: null, // outside the dataset: no evidence to score
    giveBack: null, // no survey answers to match an offer against
  };
}

const timeoutMs = () => Number(process.env.NOVA_TIMEOUT_MS) || 8000;

function withTimeout<T>(p: Promise<T>, ms: number): Promise<T> {
  return new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error(`Nova took longer than ${ms} ms`)), ms);
    p.then(
      (v) => (clearTimeout(t), resolve(v)),
      (e) => (clearTimeout(t), reject(e)),
    );
  });
}

// ---------- Mock wildcards ----------

/**
 * What links each mock profile to a goal. A profile is "related" when at least one of
 * its patterns appears in the goal or gap titles; more distinct hits rank it higher.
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

function mockWildcards(goal: string, gaps: Gap[]): Match[] {
  const text = plain(`${goal} ${gaps.map((x) => x.title).join(" ")}`);
  const related = MOCKS.map((m, order) => ({ m, order, hits: (RELATED[m.id] ?? []).filter((re) => re.test(text)).length }))
    .filter((r) => r.hits > 0)
    .sort((a, b) => b.hits - a.hits || a.order - b.order)
    .slice(0, WILDCARD_LIMIT)
    .map((r) => r.m);
  const picks = related.length ? related : MOCKS.filter((m) => m.id === FALLBACK_ID);
  return picks.map(mockMatch);
}

function mockMatch(pick: NovaProfile): Match {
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

// ---------- Entry point ----------

/**
 * Up to WILDCARD_LIMIT wildcards for the goal. Live from Nova when it is configured and
 * answers in time; the search is cached by goal and gaps, so the three lenses share one
 * Nova search and a repeated run is instant. A slow search keeps running in the
 * background and is cached, so the next run gets the live result.
 */
export async function findWildcards(input: { goal: string; gaps: Gap[]; personaId?: string | null }): Promise<Match[]> {
  if (novaConfigured()) {
    try {
      const key = { goal: input.goal, gaps: input.gaps.map((x) => x.title) };
      const { value } = await withTimeout(
        cached("nova-wildcards", key, () => searchNova(input.goal, input.gaps)),
        timeoutMs(),
      );
      if (value.length) {
        value.forEach(remember);
        return value.map(liveMatch);
      }
    } catch (err) {
      console.warn(`[nova] using mock wildcards: ${(err as Error).message}`);
    }
  }
  return mockWildcards(input.goal, input.gaps);
}
