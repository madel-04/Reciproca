/**
 * Pure CSV-row -> DB-record mappers. No I/O, so they are easy to unit test and
 * easy to adapt when real opt-in registrations replace the demo CSVs.
 */

export type CsvRow = Record<string, string>;

export interface PersonRecord {
  id: string;
  name: string;
  city: string | null;
  region: string | null;
  area: string;
  sector: string | null;
  role: string | null;
  seniority: string | null;
  years_experience: number | null;
  org_type: string | null;
  education: string | null;
  trajectory: string | null;
  recent_changes: string | null;
  employment_status: string | null;
  challenge: string | null;
  goals: string | null;
  seeking: string | null;
  network_satisfaction: number | null;
  can_help: string | null;
  mentoring_topic: string | null;
  hiring: string | null;
  reply_trigger: string | null;
  language: string | null;
  is_recruiter: 0 | 1;
  opt_in: 0 | 1;
  survey_json: string;
  imported_at: string;
}

export interface CompanyRecord {
  id: string;
  name: string;
  description: string | null;
  area: string | null;
  size: string | null;
  city: string | null;
  type: string | null;
}

export interface JobRecord {
  id: string;
  person_id: string;
  seq: number;
  company_id: string | null;
  company_name: string | null;
  description: string | null;
  area: string | null;
  city: string | null;
  title: string | null;
  start_ym: string | null;
  end_ym: string | null;
  is_current: 0 | 1;
}

export interface RelationRecord {
  id: string;
  person_a: string;
  person_b: string;
  type: string | null;
  context: string | null;
  since_year: number | null;
  last_contact: string | null;
  closeness: string | null;
  trust: "Sí" | "Quizá" | "No" | null;
}

/** Trimmed text, or null when empty. */
export function text(v: string | undefined): string | null {
  const t = (v ?? "").trim();
  return t === "" ? null : t;
}

export function int(v: string | undefined): number | null {
  const t = text(v);
  if (t === null) return null;
  const n = Number.parseInt(t, 10);
  return Number.isFinite(n) ? n : null;
}

const TRUE_WORDS = new Set(["sí", "si", "yes", "true", "1", "y", "s"]);
const FALSE_WORDS = new Set(["no", "false", "0", "n"]);

/** Parses yes/no-like cells. Returns null when the cell is empty or unrecognised. */
export function yesNo(v: string | undefined): boolean | null {
  const t = text(v)?.toLowerCase();
  if (t === undefined || t === null) return null;
  if (TRUE_WORDS.has(t)) return true;
  if (FALSE_WORDS.has(t)) return false;
  return null;
}

const RECRUITER_RE = /recruit|talent (acquisition|sourcer)|t[eé]cnic[oa] de selecci[oó]n|consultor[a]? de selecci[oó]n|headhunt/i;

export function isRecruiterRole(role: string | null): boolean {
  return role !== null && RECRUITER_RE.test(role);
}

/**
 * Maps a respuestas.csv row. The demo CSV has no consent column, so `defaultOptIn`
 * decides. Real registrations should carry an `opt_in` column, which always wins.
 */
export function mapPerson(row: CsvRow, opts: { defaultOptIn: boolean; now: string }): PersonRecord {
  const id = text(row.id);
  const area = text(row.area);
  const name = text(row.nombre_ficticio);
  if (!id || !area || !name) throw new Error(`respuestas: row missing id/area/nombre_ficticio (${JSON.stringify(row).slice(0, 80)})`);
  const role = text(row.rol_actual);
  const explicitOptIn = "opt_in" in row ? yesNo(row.opt_in) : null;
  const optIn = explicitOptIn ?? opts.defaultOptIn;
  return {
    id,
    name,
    city: text(row.ciudad),
    region: text(row.comunidad_autonoma),
    area,
    sector: text(row.sector),
    role,
    seniority: text(row.seniority),
    years_experience: int(row.anos_experiencia_total),
    org_type: text(row.tipo_empresa),
    education: text(row.formacion),
    trajectory: text(row.trayectoria),
    recent_changes: text(row.cambios_recientes),
    employment_status: text(row.p01_situacion_laboral),
    challenge: text(row.p09_reto_profesional),
    goals: text(row.p10_objetivos),
    seeking: text(row.p11_conexiones_que_buscas),
    network_satisfaction: int(row.p14_satisfaccion_red),
    can_help: text(row.p22_puede_ayudar),
    mentoring_topic: text(row.p22_tema_mentoria),
    hiring: text(row.p23_contratando),
    reply_trigger: text(row.p25_que_te_hace_contestar),
    language: text(row.idioma_respuesta),
    is_recruiter: isRecruiterRole(role) ? 1 : 0,
    opt_in: optIn ? 1 : 0,
    survey_json: JSON.stringify(row),
    imported_at: opts.now,
  };
}

export function mapCompany(row: CsvRow): CompanyRecord {
  const id = text(row.empresa_id);
  const name = text(row.nombre);
  if (!id || !name) throw new Error("empresas: row missing empresa_id/nombre");
  return {
    id,
    name,
    description: text(row.descripcion),
    area: text(row.area),
    size: text(row.tamano),
    city: text(row.ciudad),
    type: text(row.tipo),
  };
}

export function mapJob(row: CsvRow): JobRecord {
  const personId = text(row.persona_id);
  const seq = int(row.orden);
  if (!personId || seq === null) throw new Error("historial_laboral: row missing persona_id/orden");
  return {
    id: `${personId}-${seq}`,
    person_id: personId,
    seq,
    company_id: text(row.empresa_id),
    company_name: text(row.empresa),
    description: text(row.descripcion),
    area: text(row.area),
    city: text(row.ciudad),
    title: text(row.puesto),
    start_ym: text(row.inicio),
    end_ym: text(row.fin),
    is_current: yesNo(row.actual) ? 1 : 0,
  };
}

const TRUST_VALUES = new Set(["Sí", "Quizá", "No"]);

export function mapRelation(row: CsvRow): RelationRecord {
  const a = text(row.persona_a);
  const b = text(row.persona_b);
  if (!a || !b) throw new Error("relaciones: row missing persona_a/persona_b");
  const trust = text(row.confianza_para_pedir_ayuda);
  return {
    id: `${a}-${b}`,
    person_a: a,
    person_b: b,
    type: text(row.tipo_relacion),
    context: text(row.contexto),
    since_year: int(row.desde),
    last_contact: text(row.ultimo_contacto),
    closeness: text(row.cercania),
    trust: trust && TRUST_VALUES.has(trust) ? (trust as RelationRecord["trust"]) : null,
  };
}
