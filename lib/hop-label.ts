// Pure hop labels — safe for client components (no fs / loadData).
import type { PathHop, Relation } from "./types";

const TIPO_EN: Record<string, string> = {
  "Compañeros/as de trabajo ahora": "current coworkers",
  "Excompañeros/as": "former coworkers",
  "Compañeros/as de estudios": "studied together",
  "Amigos/as o conocidos/as de la ciudad": "friends in the city",
  "Cliente o proveedor": "client or supplier",
  "Se conocieron en eventos o comunidades del sector": "met at industry events",
  "Recruiter y candidato/a": "recruiter and candidate",
  "Contacto online sin trato": "online contact",
};

/** Common kit contextos → short English. Unknown strings are cleaned, not dropped. */
const CONTEXTO_EN: Record<string, string> = {
  "LinkedIn u otra red": "LinkedIn",
  "Estudios de arquitectura": "architecture school",
  "Estudios de administración de empresas": "business school",
};

/** "Estudios de …" subjects, read as "law studies". */
const STUDIES_EN: Record<string, string> = {
  derecho: "law",
  informática: "computer science",
  "ingeniería aeronáutica": "aeronautical engineering",
  marketing: "marketing",
  periodismo: "journalism",
};

/** What people share in a city ("Salud en Madrid"): the 15 areas of config/areas.yaml, plus freelance work. */
const IN_CITY_EN: Record<string, string> = {
  Encargos: "freelance projects",
  Salud: "health",
  Educación: "education",
  "Ciencia e investigación": "science and research",
  Agroalimentación: "food and farming",
  "Finanzas y seguros": "finance and insurance",
  Tecnología: "technology",
  "Derecho y consultoría": "law and consulting",
  "Sector público y tercer sector": "public and non-profit sector",
  "Marketing y RR. HH.": "marketing and HR",
  "Cultura, medios y diseño": "culture, media and design",
  "Hostelería, turismo y ocio": "hospitality, tourism and leisure",
  "Retail y moda": "retail and fashion",
  "Construcción e inmobiliaria": "construction and real estate",
  "Industria y energía": "industry and energy",
  Logística: "logistics",
};

/** Public bodies have no invented name in the kit, only a description: "Hospital público · Madrid". */
const PUBLIC_BODY_EN: Record<string, string> = {
  "Administración autonómica": "regional government office",
  "Administración General del Estado": "central government office",
  Ayuntamiento: "city council",
  "Centro de investigación público": "public research centre",
  "Centro de salud": "health centre",
  "Hospital público": "public hospital",
  "Instituto o colegio público": "public school",
  "Universidad pública": "public university",
};

const ABROAD_EN: Record<string, string> = {
  "Reino Unido": "the United Kingdom",
  Sudamérica: "South America",
};

/** "Hospital público · Madrid" → "public hospital in Madrid"; null for a company with a name of its own. */
function publicBody(name: string): string | null {
  const [kind, place] = name.split(" · ");
  const english = PUBLIC_BODY_EN[kind];
  if (!english || !place) return null;
  const abroad = /^Extranjero \((.+)\)$/.exec(place)?.[1];
  return `${english} in ${abroad ? (ABROAD_EN[abroad] ?? abroad) : place}`;
}

/** A company's name on its own: names stay as they are, public bodies are described in English. */
export function companyName(name: string): string {
  const body = publicBody(name);
  return body ? body[0].toUpperCase() + body.slice(1) : name;
}

/** The same inside a sentence, after "at": "Motoria", "a public hospital in Madrid". */
export function atCompany(name: string): string {
  const body = publicBody(name);
  return body ? `a ${body}` : name;
}

/** "Motoria (E024), otra oficina" → "Motoria, otra oficina" */
function stripEmpresaId(s: string): string {
  return s.replace(/\s*\(E\d+\)/g, "").replace(/\s+/g, " ").trim();
}

/** The kit's patterns that carry a name or a city, in English; null when none fits. */
function translatePattern(raw: string): string | null {
  const subject = /^Estudios de (.+)$/i.exec(raw)?.[1];
  if (subject) return `${STUDIES_EN[subject] ?? subject} studies`;

  const recruiter = /^Proceso de selección de (.+)$/.exec(raw)?.[1];
  if (recruiter) return `hiring process with ${recruiter}`;

  const inCity = /^(.+) en (.+)$/.exec(raw);
  if (inCity && IN_CITY_EN[inCity[1]]) return `${IN_CITY_EN[inCity[1]]} in ${inCity[2]}`;

  const otherOffice = /^(.+), otra oficina$/.exec(raw)?.[1];
  if (otherOffice) return `${publicBody(otherOffice) ?? otherOffice}, another office`;

  return publicBody(raw);
}

/**
 * Short English label for one edge: prefer a clear context, else the relationship type,
 * then ", since YEAR" when known. Hidden ties already store English in contexto.
 */
export function hopLabel(rel: Relation): string {
  const since = Number.isFinite(rel.desde) && rel.desde > 0 ? `, since ${rel.desde}` : "";
  const raw = stripEmpresaId((rel.contexto || "").trim());

  if (rel.hidden && raw) return raw; // already "Worked together at X until Y"

  const mapped = CONTEXTO_EN[raw] ?? translatePattern(raw);
  if (mapped) return `${mapped}${since}`;

  // City-only context with a friendship tipo → "friends in Sevilla"
  if (raw && TIPO_EN[rel.tipo_relacion] === "friends in the city" && !/[,(]/.test(raw) && raw.length < 40) {
    return `friends in ${raw}${since}`;
  }

  if (raw && raw !== rel.tipo_relacion) {
    return `${raw}${since}`;
  }

  return `${TIPO_EN[rel.tipo_relacion] ?? rel.tipo_relacion}${since}`;
}

/** Label to show next to a hop name (live paths set `label`; older demo bundles may only have contexto). */
export function hopCaption(h: PathHop): string | undefined {
  if (h.label) return h.label;
  if (!h.contexto) return undefined;
  if (h.hidden) return h.contexto;
  return hopLabel({
    persona_a: "",
    persona_b: "",
    tipo_relacion: h.contexto,
    contexto: h.contexto,
    desde: 0,
    ultimo_contacto: "",
    cercania: h.cercania ?? "",
    confianza_para_pedir_ayuda: h.confianza ?? "",
    hidden: h.hidden,
  });
}
