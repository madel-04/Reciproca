// English labels for the people on a warm path. Used in the browser, so it must not import lib/graph.ts (server-only).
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

function stripEmpresaId(s: string): string {
  return s.replace(/\s*\(E\d+\)\s*/g, " ").replace(/\s+/g, " ").trim();
}

/**
 * Short English label for one edge: prefer a clear context, else the relationship type,
 * then ", since YEAR" when known. Hidden ties already store English in contexto.
 */
export function hopLabel(rel: Relation): string {
  const since = Number.isFinite(rel.desde) && rel.desde > 0 ? `, since ${rel.desde}` : "";
  const raw = stripEmpresaId((rel.contexto || "").trim());

  if (rel.hidden && raw) return raw; // already "Worked together at X until Y"

  const mapped = CONTEXTO_EN[raw];
  if (mapped) return `${mapped}${since}`;

  if (/^Estudios de /i.test(raw)) {
    const subject = raw.replace(/^Estudios de /i, "").trim();
    return `${subject} studies${since}`;
  }

  // City-only context with a friendship tipo → "friends in Sevilla"
  if (raw && TIPO_EN[rel.tipo_relacion] === "friends in the city" && !/[,(]/.test(raw) && raw.length < 40) {
    return `friends in ${raw}${since}`;
  }

  if (raw && raw !== rel.tipo_relacion) {
    // Company / place names and other free text: keep readable, drop Spanish filler if we know the tipo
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
