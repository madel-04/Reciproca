// Relationship graph built from relaciones.json plus hidden ex-colleague ties (undirected), plus warm-path search.
import { loadData } from "./data";
import type { CompanyDoor, Contact, PathHop, Relation, WarmPath } from "./types";

type Edge = { to: string; rel: Relation; weight: number };

const CERCANIA: Record<string, number> = { Fuerte: 1, Media: 0.7, "Débil": 0.3 };
const CONFIANZA: Record<string, number> = { "Sí": 1, "Quizá": 0.7, No: 0.2 };
// How you know each other: real shared work or life beats a one-off or online-only tie.
const TIPO_RELACION: Record<string, number> = {
  "Compañeros/as de trabajo ahora": 1,
  "Excompañeros/as": 1,
  "Compañeros/as de estudios": 0.95,
  "Amigos/as o conocidos/as de la ciudad": 0.95,
  "Cliente o proveedor": 0.9,
  "Se conocieron en eventos o comunidades del sector": 0.9,
  "Recruiter y candidato/a": 0.65,
  "Contacto online sin trato": 0.5,
};
// When you last spoke: a recent tie is a warmer path than a dormant one.
const ULTIMO_CONTACTO: Record<string, number> = {
  "Este mes": 1,
  "Hace 1-6 meses": 0.95,
  "Hace 6-12 meses": 0.85,
  "Hace 1-3 años": 0.7,
  "Hace más de 3 años": 0.55,
};
const UNKNOWN_FACTOR = 0.8;

/** 0–1: how comfortable is it to ask for help across this edge (closeness × trust × relationship type × recency). */
export function edgeWeight(r: Relation): number {
  return (
    (CERCANIA[r.cercania] ?? 0.3) *
    (CONFIANZA[r.confianza_para_pedir_ayuda] ?? 0.2) *
    (TIPO_RELACION[r.tipo_relacion] ?? UNKNOWN_FACTOR) *
    (ULTIMO_CONTACTO[r.ultimo_contacto] ?? UNKNOWN_FACTOR)
  );
}

let adj: Map<string, Edge[]> | null = null;
export function graph(): Map<string, Edge[]> {
  if (adj) return adj;
  adj = new Map();
  for (const r of loadData().relations) {
    const w = edgeWeight(r);
    const push = (a: string, b: string) => {
      const list = adj!.get(a) ?? [];
      const existing = list.find((e) => e.to === b);
      if (!existing) list.push({ to: b, rel: r, weight: w });
      else if (w > existing.weight) Object.assign(existing, { rel: r, weight: w });
      adj!.set(a, list);
    };
    push(r.persona_a, r.persona_b);
    push(r.persona_b, r.persona_a);
  }
  return adj;
}

export function neighbours(id: string): Edge[] {
  return graph().get(id) ?? [];
}

function name(id: string) {
  return loadData().profiles.get(id)?.name ?? id;
}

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

function hop(id: string, via?: Edge): PathHop {
  return via
    ? {
        id,
        name: name(id),
        cercania: via.rel.cercania,
        confianza: via.rel.confianza_para_pedir_ayuda,
        contexto: via.rel.contexto || via.rel.tipo_relacion,
        label: hopLabel(via.rel),
        ...(via.rel.hidden ? { hidden: true } : {}),
      }
    : { id, name: name(id) };
}

// Thresholds lowered from 0.6 / 0.3 when type and recency joined edgeWeight, so the share of strong paths stays about the same.
function strength(score: number): WarmPath["strength"] {
  return score >= 0.5 ? "strong" : score >= 0.25 ? "medium" : "weak";
}

// "Reconnect first": a tie the user trusts and is close to, but hasn't spoken to in over a year.
const DORMANT_TRUST = new Set(["Sí", "Quizá"]);
const DORMANT_CLOSENESS = new Set(["Media", "Fuerte"]);
const DORMANT_LAST_CONTACT = new Set(["Hace 1-3 años", "Hace más de 3 años"]);

/** Trusted (Sí/Quizá), close (Media/Fuerte), last contact over a year ago. Hidden ties are always Débil, so never dormant. */
export function isDormant(r: Relation): boolean {
  return (
    DORMANT_TRUST.has(r.confianza_para_pedir_ayuda) &&
    DORMANT_CLOSENESS.has(r.cercania) &&
    DORMANT_LAST_CONTACT.has(r.ultimo_contacto)
  );
}

/** The first hop after "you": also says whether the user should reconnect with this contact first. */
function firstHop(id: string, edge: Edge): PathHop {
  return { ...hop(id, edge), ...(isDormant(edge.rel) ? { dormant: true } : {}) };
}

/** A direct contact of `personaId` that is dormant: the only people a reconnect message can go to. */
export function isDormantContact(personaId: string, contactId: string): boolean {
  const e = neighbours(personaId).find((x) => x.to === contactId);
  return !!e && isDormant(e.rel);
}

/** How `a` knows `b` in English (hopLabel), when they are directly linked. */
export function tieBetween(a: string, b: string): { label: string; rel: Relation } | null {
  const e = neighbours(a).find((x) => x.to === b);
  return e ? { label: hopLabel(e.rel), rel: e.rel } : null;
}

/**
 * Best path from → to of at most 2 hops (from → X → to), preferring close, trusted edges.
 * Score is the product of edge weights; a direct edge is discounted slightly less than a
 * 2-hop path so a strong intro can beat a weak direct link.
 */
export function warmPath(from: string, to: string): WarmPath | null {
  if (from === to) return null;
  let best: WarmPath | null = null;

  const direct = neighbours(from).find((e) => e.to === to);
  if (direct) {
    best = { hops: [hop(from), firstHop(to, direct)], score: direct.weight, strength: strength(direct.weight) };
  }

  const toEdges = new Map(neighbours(to).map((e) => [e.to, e]));
  for (const e1 of neighbours(from)) {
    const e2 = toEdges.get(e1.to);
    if (!e2) continue;
    const score = e1.weight * e2.weight * 0.9;
    if (!best || score > best.score) {
      best = { hops: [hop(from), firstHop(e1.to, e1), hop(to, e2)], score, strength: strength(score) };
    }
  }
  return best;
}

/** Direct contacts of a person, closest first. */
export function contactsOf(id: string): Contact[] {
  const { profiles } = loadData();
  return neighbours(id)
    .sort((a, b) => b.weight - a.weight)
    .map((e) => ({
      id: e.to,
      name: name(e.to),
      role: profiles.get(e.to)?.role ?? "",
      cercania: e.rel.cercania,
      confianza: e.rel.confianza_para_pedir_ayuda,
      ...(isDormant(e.rel) ? { dormant: true } : {}),
    }));
}

/**
 * Who in `id`'s network (1–2 hops) has worked at one of `companyIds`.
 * Returns the best door per company/insider, current employees first.
 */
export function doorsToCompanies(id: string, companyIds: string[]): CompanyDoor[] {
  const { historyByPerson, companies, profiles } = loadData();
  const wanted = new Set(companyIds);
  if (!wanted.size) return [];

  // Everyone within 2 hops.
  const reach = new Set<string>();
  for (const e1 of neighbours(id)) {
    reach.add(e1.to);
    for (const e2 of neighbours(e1.to)) if (e2.to !== id) reach.add(e2.to);
  }

  const doors: CompanyDoor[] = [];
  for (const pid of reach) {
    for (const stint of historyByPerson.get(pid) ?? []) {
      if (!wanted.has(stint.empresa_id)) continue;
      const path = warmPath(id, pid);
      if (!path) continue;
      doors.push({
        companyId: stint.empresa_id,
        companyName: companies.get(stint.empresa_id)?.nombre ?? stint.empresa,
        insider: { id: pid, name: name(pid), role: profiles.get(pid)?.role ?? stint.puesto, current: stint.actual === "Sí" },
        path,
      });
    }
  }
  // Dedupe per company+insider, rank current employees and stronger paths first.
  const seen = new Set<string>();
  return doors
    .sort((a, b) => Number(b.insider.current) - Number(a.insider.current) || b.path.score - a.path.score)
    .filter((d) => {
      const k = `${d.companyId}:${d.insider.id}`;
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    });
}
