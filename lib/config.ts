import fs from "node:fs";
import path from "node:path";
import YAML from "yaml";
import { z } from "zod";

/** Root of the project; config files live in <root>/config. Override with TM_ROOT. */
export const PROJECT_ROOT = process.env.TM_ROOT ?? process.cwd();
const CONFIG_DIR = path.join(PROJECT_ROOT, "config");

function readYaml(file: string): unknown {
  return YAML.parse(fs.readFileSync(path.join(CONFIG_DIR, file), "utf8"));
}

// ---------------------------------------------------------------------------
// Areas
// ---------------------------------------------------------------------------

const AreasSchema = z.object({
  areas: z.array(z.string().min(1)).length(15),
  adjacent: z.array(z.tuple([z.string(), z.string()])),
});
export type AreasConfig = z.infer<typeof AreasSchema>;

export function parseAreas(raw: unknown): AreasConfig {
  const cfg = AreasSchema.parse(raw);
  const known = new Set(cfg.areas);
  if (known.size !== cfg.areas.length) throw new Error("areas.yaml: duplicate area");
  for (const [a, b] of cfg.adjacent) {
    if (!known.has(a) || !known.has(b)) throw new Error(`areas.yaml: unknown area in adjacency [${a}, ${b}]`);
    if (a === b) throw new Error(`areas.yaml: self-adjacency for ${a}`);
  }
  return cfg;
}

// ---------------------------------------------------------------------------
// Capabilities
// ---------------------------------------------------------------------------

const CapabilitySchema = z.object({
  id: z.string().regex(/^[a-z][a-z0-9_]*$/, "capability id must be snake_case"),
  name: z.string().min(1),
  definition: z.string().min(1),
  keywords: z.array(z.string()).default([]),
  industries: z
    .array(
      z.object({
        area: z.string(),
        prior_weight: z.number().min(0).max(1),
        note: z.string().optional(),
      }),
    )
    .min(1),
});
const CapabilitiesSchema = z.object({ capabilities: z.array(CapabilitySchema).min(1) });
export type Capability = z.infer<typeof CapabilitySchema>;

export function parseCapabilities(raw: unknown, areas: AreasConfig): Capability[] {
  const { capabilities } = CapabilitiesSchema.parse(raw);
  const known = new Set(areas.areas);
  const ids = new Set<string>();
  for (const c of capabilities) {
    if (ids.has(c.id)) throw new Error(`capabilities.yaml: duplicate id ${c.id}`);
    ids.add(c.id);
    const seen = new Set<string>();
    for (const ind of c.industries) {
      if (!known.has(ind.area)) throw new Error(`capabilities.yaml: ${c.id} maps to unknown area "${ind.area}"`);
      if (seen.has(ind.area)) throw new Error(`capabilities.yaml: ${c.id} lists area "${ind.area}" twice`);
      seen.add(ind.area);
    }
  }
  return capabilities;
}

// ---------------------------------------------------------------------------
// Engine
// ---------------------------------------------------------------------------

const EngineSchema = z.object({
  llm: z.object({
    model: z.string().min(1),
    effort: z.enum(["low", "medium", "high", "xhigh", "max"]),
    max_tokens: z.number().int().positive(),
    json_retries: z.number().int().min(0),
  }),
  scoring: z.object({
    weights: z.object({
      capability_overlap: z.number(),
      evidence_strength: z.number(),
      seniority_fit: z.number(),
      distance_bonus: z.number(),
    }),
    strength_values: z.object({ strong: z.number(), medium: z.number(), weak: z.number() }),
    seniority_fit: z.object({ match: z.number(), mismatch: z.number(), unknown: z.number() }),
    min_capability_overlap: z.number().min(0).max(1),
  }),
  results: z.object({
    own_universe_top: z.number().int().positive(),
    parallel_universes_top: z.number().int().positive(),
    parallel_min_score: z.number().min(0).max(1),
  }),
  contact_paths: z.object({ max_hops: z.number().int().positive() }),
  intro: z.object({ max_words: z.number().int().positive() }),
});
export type EngineConfig = z.infer<typeof EngineSchema>;

// ---------------------------------------------------------------------------
// Cached loaders
// ---------------------------------------------------------------------------

let areasCache: AreasConfig | undefined;
let capsCache: Capability[] | undefined;
let engineCache: EngineConfig | undefined;

export function loadAreas(): AreasConfig {
  return (areasCache ??= parseAreas(readYaml("areas.yaml")));
}

export function loadCapabilities(): Capability[] {
  return (capsCache ??= parseCapabilities(readYaml("capabilities.yaml"), loadAreas()));
}

export function loadEngineConfig(): EngineConfig {
  return (engineCache ??= EngineSchema.parse(readYaml("engine.yaml")));
}

/** Clears cached config (tests, admin edits). */
export function resetConfigCache(): void {
  areasCache = capsCache = engineCache = undefined;
}
