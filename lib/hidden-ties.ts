// Hidden ties: people who worked at the same company at the same time (historial_laboral)
// but are not linked in relaciones. Added to the graph as inferred ex-colleague ties, marked
// `hidden` so the UI and intros can say "you worked together at X until Y".
import { atCompany } from "./hop-label";
import type { Company, Relation, WorkStint } from "./types";

type YM = { y: number; m: number };

const parseYM = (s: string): YM | null => {
  const m = /^(\d{4})-(\d{2})/.exec(s.trim());
  return m ? { y: Number(m[1]), m: Number(m[2]) } : null;
};
const months = (d: YM) => d.y * 12 + d.m;
const later = (a: YM, b: YM) => (months(a) >= months(b) ? a : b);
const earlier = (a: YM, b: YM) => (months(a) <= months(b) ? a : b);

/** Company sizes under 250 people (the kit's `tamano` values). */
const SMALL_COMPANY = new Set(["Pequeña empresa o startup (<50)", "Pyme (50-250)"]);
/** Months of overlap at a small company that make the tie "Media" instead of "Débil". */
export const MEDIA_MIN_MONTHS = 12;

const isCurrent = (s: WorkStint) => s.actual === "Sí" || !s.fin.trim();

/** Same five levels as relaciones.ultimo_contacto, from months since they stopped overlapping. */
export function recencyLabel(monthsAgo: number): string {
  if (monthsAgo < 1) return "Este mes";
  if (monthsAgo <= 6) return "Hace 1-6 meses";
  if (monthsAgo <= 12) return "Hace 6-12 meses";
  if (monthsAgo <= 36) return "Hace 1-3 años";
  return "Hace más de 3 años";
}

/**
 * Ex-colleague ties inferred from work history.
 *  - same empresa_id (self-employed rows have none and never count), stints overlapping by ≥1 month
 *  - skipped when the pair is already in `existing`, or when both still work there
 *    (current colleagues are left out for now: an intro through a coworker could expose a discreet search)
 *  - recency from when the overlap ended; closeness "Media" for ≥12 months at a company under 250 people,
 *    otherwise "Débil"; trust "Quizá"
 * When a pair overlapped at several companies, the most recent overlap wins.
 */
export function inferHiddenTies(
  history: WorkStint[],
  companies: Map<string, Company>,
  existing: Relation[],
  now: YM,
): Relation[] {
  const pairKey = (a: string, b: string) => (a < b ? `${a}|${b}` : `${b}|${a}`);
  const linked = new Set(existing.map((r) => pairKey(r.persona_a, r.persona_b)));

  const byCompany = new Map<string, WorkStint[]>();
  for (const s of history) {
    if (!s.empresa_id) continue;
    const list = byCompany.get(s.empresa_id) ?? [];
    list.push(s);
    byCompany.set(s.empresa_id, list);
  }

  type Found = { a: string; b: string; company: string; start: YM; end: YM; overlap: number };
  const best = new Map<string, Found>();
  for (const [companyId, stints] of byCompany) {
    for (let i = 0; i < stints.length; i++) {
      for (let j = i + 1; j < stints.length; j++) {
        const [x, y] = [stints[i], stints[j]];
        if (x.persona_id === y.persona_id) continue;
        if (isCurrent(x) && isCurrent(y)) continue;
        const key = pairKey(x.persona_id, y.persona_id);
        if (linked.has(key)) continue;
        const xs = parseYM(x.inicio), ys = parseYM(y.inicio);
        if (!xs || !ys) continue;
        const xe = isCurrent(x) ? now : parseYM(x.fin), ye = isCurrent(y) ? now : parseYM(y.fin);
        if (!xe || !ye) continue;
        const start = later(xs, ys), end = earlier(xe, ye);
        const overlap = months(end) - months(start);
        if (overlap < 1) continue;
        const prev = best.get(key);
        if (!prev || months(end) > months(prev.end) || (months(end) === months(prev.end) && overlap > prev.overlap)) {
          best.set(key, { a: x.persona_id, b: y.persona_id, company: companyId, start, end, overlap });
        }
      }
    }
  }

  return [...best.values()].map((f) => {
    const company = companies.get(f.company);
    const small = SMALL_COMPANY.has(company?.tamano ?? "");
    const name = company?.nombre ?? f.company;
    return {
      persona_a: f.a,
      persona_b: f.b,
      tipo_relacion: "Excompañeros/as",
      contexto: `Worked together at ${atCompany(name)} until ${f.end.y}`,
      desde: f.start.y,
      ultimo_contacto: recencyLabel(months(now) - months(f.end)),
      cercania: small && f.overlap >= MEDIA_MIN_MONTHS ? "Media" : "Débil",
      confianza_para_pedir_ayuda: "Quizá",
      hidden: true,
      empresa: name,
      hasta: f.end.y,
    };
  });
}

/** "Now" for recency: the month of the latest survey answer, so results don't drift with the clock. */
export function referenceMonth(dates: string[]): YM {
  const parsed = dates.map(parseYM).filter((d): d is YM => !!d);
  return parsed.length ? parsed.reduce(later) : { y: 2026, m: 12 };
}
