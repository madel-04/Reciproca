// Loads the hackathon kit (JSON) and the enriched profiles. Server-only.
import fs from "node:fs";
import path from "node:path";
import { inferHiddenTies, referenceMonth } from "./hidden-ties";
import type { Company, Profile, RawPersona, Relation, WorkStint } from "./types";

const ROOT = process.cwd();
export const KIT_DIR = path.join(ROOT, "data", "kit_hackathon_networking", "json");
export const PROFILES_PATH = path.join(ROOT, "data", "profiles.json");
/** Demo-mode bundles, one per persona: data/demo/<personaId>.json. */
export const DEMO_DIR = path.join(ROOT, "data", "demo");

/** Path of a persona's demo bundle, or null when the id is not a persona id (keeps reads inside DEMO_DIR). */
export function demoPath(personaId: string): string | null {
  return /^R\d{3}$/.test(personaId) ? path.join(DEMO_DIR, `${personaId}.json`) : null;
}

function readJson<T>(file: string): T {
  return JSON.parse(fs.readFileSync(file, "utf8")) as T;
}

let cache: {
  personas: RawPersona[];
  byId: Map<string, RawPersona>;
  history: WorkStint[];
  historyByPerson: Map<string, WorkStint[]>;
  companies: Map<string, Company>;
  relations: Relation[];
  profiles: Map<string, Profile>;
} | null = null;

export function loadData() {
  if (cache) return cache;
  const personas = readJson<RawPersona[]>(path.join(KIT_DIR, "respuestas.json"));
  const history = readJson<WorkStint[]>(path.join(KIT_DIR, "historial_laboral.json"));
  const companiesArr = readJson<Company[]>(path.join(KIT_DIR, "empresas.json"));
  const reported = readJson<Relation[]>(path.join(KIT_DIR, "relaciones.json"));

  const byId = new Map(personas.map((p) => [p.id, p]));
  const historyByPerson = new Map<string, WorkStint[]>();
  for (const h of history) {
    const list = historyByPerson.get(h.persona_id) ?? [];
    list.push(h);
    historyByPerson.set(h.persona_id, list);
  }
  const companies = new Map(companiesArr.map((c) => [c.empresa_id, c]));
  // Reported ties plus hidden ex-colleague ties inferred from overlapping work history (marked `hidden`).
  const now = referenceMonth(personas.map((p) => String(p.fecha_respuesta ?? "")));
  const relations = [...reported, ...inferHiddenTies(history, companies, reported, now)];

  // Enriched profiles if available; heuristic fallback otherwise (so the app runs before enrichment).
  const enriched = fs.existsSync(PROFILES_PATH) ? readJson<Profile[]>(PROFILES_PATH) : [];
  const enrichedById = new Map(enriched.map((p) => [p.id, p]));
  const profiles = new Map<string, Profile>();
  for (const p of personas) profiles.set(p.id, enrichedById.get(p.id) ?? fallbackProfile(p));

  cache = { personas, byId, history, historyByPerson, companies, relations, profiles };
  return cache;
}

const s = (v: unknown) => (v === undefined || v === null ? "" : String(v).trim());
export const splitList = (v: unknown) =>
  s(v)
    .split(";")
    .map((x) => x.trim())
    .filter(Boolean);

/** "Marenta Hoteles (E036); Viventa (E032)" → [{id:"E036", name:"Marenta Hoteles"}, …] */
export function parseTargetCompanies(v: unknown): { id: string; name: string }[] {
  return splitList(v)
    .map((part) => {
      const m = part.match(/^(.*)\((E\d+)\)\s*$/);
      return m ? { id: m[2], name: m[1].trim() } : null;
    })
    .filter((x): x is { id: string; name: string } => x !== null);
}

/** Fields copied verbatim from the dataset; Claude fills the rest in scripts/enrich.ts. */
export function baseProfile(p: RawPersona) {
  return {
    id: p.id,
    name: s(p.nombre_ficticio),
    city: s(p.ciudad),
    sector: s(p.sector),
    area: s(p.area),
    role: s(p.rol_actual),
    seniority: s(p.seniority),
    target_companies: parseTargetCompanies(p.p26_empresas_objetivo),
    reply_trigger: s(p.p25_que_te_hace_contestar),
    is_recruiter: /recruit|selecci|talent/i.test(s(p.rol_actual)),
  };
}

/** Cheap, non-LLM profile used when data/profiles.json lacks a person. */
export function fallbackProfile(p: RawPersona): Profile {
  return {
    ...baseProfile(p),
    summary: `${s(p.rol_actual)} (${s(p.sector)}, ${s(p.ciudad)})`,
    problems_solved: [s(p.cambios_recientes), s(p.p09_reto_profesional)].filter(Boolean),
    transferable_skills: [],
    situations_lived: [s(p.cambios_recientes)].filter(Boolean),
    career_pivots: [],
    unusual_path_score: 0,
    can_help_with: [...splitList(p.p22_puede_ayudar), s(p.p22_tema_mentoria)].filter(Boolean),
    mentoring_topic: s(p.p22_tema_mentoria),
    goals: splitList(p.p10_objetivos),
    enriched: false,
  };
}

export function getProfile(id: string): Profile | undefined {
  return loadData().profiles.get(id);
}

export function getPersona(id: string): RawPersona | undefined {
  return loadData().byId.get(id);
}

/**
 * Compact, readable dump of a person's raw row + career history, for prompts. Without the companies
 * they want to reach (P26): only the gaps prompt gives those, saying which ones the user wrote
 * themselves (targetsContext in lib/engine.ts).
 */
export function personaContext(id: string): string {
  const { byId, historyByPerson } = loadData();
  const p = byId.get(id);
  if (!p) return "";
  const keep = [
    "nombre_ficticio", "ciudad", "sector", "area", "rol_actual", "seniority", "anos_experiencia_total",
    "formacion", "trayectoria", "cambios_recientes", "p02_situacion_detalle", "p07_comunidades",
    "p09_reto_profesional", "p10_objetivos", "p11_conexiones_que_buscas", "p12_mayor_frustracion",
    "p13_que_has_probado", "p17_herramienta_ideal", "p22_puede_ayudar", "p22_tema_mentoria",
    "p25_que_te_hace_contestar",
  ];
  const lines = keep.filter((k) => s(p[k])).map((k) => `${k}: ${s(p[k])}`);
  const hist = (historyByPerson.get(id) ?? [])
    .sort((a, b) => a.orden - b.orden)
    .map((h) => `- ${h.inicio}→${h.fin || "now"} ${h.puesto} @ ${h.empresa} (${h.area}, ${h.ciudad})`);
  return [...lines, "historial_laboral:", ...hist].join("\n");
}
