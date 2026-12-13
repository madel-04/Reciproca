// Shared types for Talent Universe.
import type { SiteLang } from "./site-language";

/** A raw row from respuestas.json (Spanish column names). */
export type RawPersona = Record<string, string | number> & {
  id: string;
  nombre_ficticio: string;
  ciudad: string;
  sector: string;
  area: string;
  rol_actual: string;
};

export type WorkStint = {
  persona_id: string;
  orden: number;
  empresa_id: string;
  empresa: string;
  descripcion: string;
  area: string;
  ciudad: string;
  puesto: string;
  inicio: string;
  fin: string;
  actual: string;
};

export type Company = {
  empresa_id: string;
  nombre: string;
  descripcion: string;
  area: string;
  tamano: string;
  ciudad: string;
  tipo: string;
};

export type Relation = {
  persona_a: string;
  persona_b: string;
  tipo_relacion: string;
  contexto: string;
  desde: number;
  ultimo_contacto: string;
  cercania: string; // Fuerte | Media | Débil
  confianza_para_pedir_ayuda: string; // Sí | Quizá | No
  /** Inferred from work history (lib/hidden-ties.ts), not reported in relaciones. */
  hidden?: boolean;
  /** For hidden ties: the company they worked at together, and the year the overlap ended. */
  empresa?: string;
  hasta?: number;
};

/** Enriched profile, one per person (data/profiles.json). */
export type Profile = {
  id: string;
  name: string;
  city: string;
  sector: string;
  area: string;
  role: string;
  seniority: string;
  summary: string;
  problems_solved: string[];
  transferable_skills: string[];
  situations_lived: string[];
  career_pivots: string[];
  unusual_path_score: number; // 0–3
  can_help_with: string[];
  mentoring_topic: string;
  goals: string[];
  target_companies: { id: string; name: string }[];
  reply_trigger: string; // p25, original language
  is_recruiter: boolean;
  enriched: boolean; // false = heuristic fallback, not Claude
};

export type GapType = "people" | "knowledge" | "visibility" | "access" | "skill";

export type Gap = {
  id: string;
  type: GapType;
  title: string;
  why: string;
};

export type GapsResponse = {
  gaps: Gap[];
  overlooked: string;
};

export type Lens = "other" | "been" | "unusual" | "comp";

export const LENSES: { id: Lens; label: string; color: string }[] = [
  { id: "other", label: "Other industries", color: "#3DD9C1" },
  { id: "been", label: "Been there", color: "#5AA9FF" },
  { id: "unusual", label: "Unusual paths", color: "#F27EB5" },
  // Lime — apart from teal/blue/pink lenses, amber wildcards, grey contacts (#77).
  { id: "comp", label: "Complementary skills", color: "#C8F04D" },
];

export const WILDCARD_COLOR = "#F5A524";
/** Your direct contacts, who aren't in any lens. */
export const CONTACT_COLOR = "#A6ACC4";

export type PathHop = {
  id: string;
  name: string;
  cercania?: string;
  confianza?: string;
  contexto?: string;
  /** Short English how-you-know label for this hop (from tipo_relacion / contexto / desde). */
  label?: string;
  /** The edge into this hop is a hidden ex-colleague tie; contexto then reads "Worked together at X until Y". */
  hidden?: boolean;
  /** Only on hops[1], your own contact: a trusted tie you haven't spoken to in over a year. Reconnect before asking. */
  dormant?: boolean;
};

export type WarmPath = {
  hops: PathHop[]; // [you, X, target] or [you, target]
  strength: "strong" | "medium" | "weak";
  score: number;
};

export type Match = {
  id: string;
  name: string;
  role: string;
  city: string;
  area: string;
  lens: Lens | "wildcard";
  why: string;
  warmPath: WarmPath | null;
  source: "dataset" | "nova";
  /**
   * Match strength 0–1, never set by Claude. Sets how far the node sits from "You" in the
   * graph. Dataset people: computed in code. Live Nova people: Nova's own fit for the
   * search (`source: "nova"`). Null for the mock wildcards, which have no fit.
   */
  score?: number | null;
  /**
   * One sentence on what the user can offer this person ("give before you ask").
   * Null when there is no genuine overlap; never stretched to fill the slot.
   */
  giveBack?: string | null;
};

export type Contact = {
  id: string;
  name: string;
  role: string;
  cercania: string;
  confianza: string;
  /** How you know them, in short English (lib/hop-label.ts). Missing in answers saved before it existed. */
  label?: string;
  /** A trusted tie you haven't spoken to in over a year (lib/graph.ts isDormant): reconnect before asking. */
  dormant?: boolean;
};

export type CompanyDoor = {
  companyId: string;
  companyName: string;
  insider: { id: string; name: string; role: string; current: boolean };
  path: WarmPath;
};

export type MatchesResponse = {
  lens: Lens;
  me: { id: string | null; name: string };
  contacts: Contact[];
  matches: Match[];
  /** First of `wildcards`, kept for older code and demo bundles. */
  wildcard: Match | null;
  /** Up to 3 people from outside the dataset (Nova) related to the goal, most related first. */
  wildcards?: Match[];
  doors: CompanyDoor[];
};

export type DemoBundle = {
  personaId: string;
  goal: string;
  have: string;
  gaps: GapsResponse;
  /** Per-lens results. Older bundles may omit newer lenses (e.g. Complementary skills). */
  matches: Partial<Record<Lens, MatchesResponse>>;
  /** The language the saved intros are written in: the persona's survey language. Other languages ask Claude live. */
  introLang: SiteLang;
  intros: Record<string, { message: string; shorter: string }>; // key: matchId
};
