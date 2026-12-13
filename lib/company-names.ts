// Is a company named in what the user wrote? Pure and client-safe: the prompts (lib/engine.ts),
// the doors box on the Universe screen and the checks on Claude's answers all ask here, so they
// agree on which companies the user has named and which only their survey has.

/** Words that say what kind of company it is: "Lofasol" is enough to name "Estudio Lofasol". */
const KIND = new Set(
  `abogados academia agencia asesoria asociacion banco bodegas centro clinica construcciones consultores cooperativa diario
  ediciones editorial escuela estudio farmacia fundacion grupo hotel hoteles ingenieria instituto laboratorios producciones
  restaurante seguros talleres tiendas viajes`.split(/\s+/),
);

/** Lower case, no accents: people type "brujula media". */
const fold = (text: string) => text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

/** The part of a company's name that tells it apart: "Marenta Hoteles" → "Marenta". */
export function companyCore(name: string): string {
  const core = name.split(/\s+/).filter((word) => !KIND.has(fold(word)));
  return core.length ? core.join(" ") : name;
}

/** `word` as a whole word in `text`, exactly as written. */
export function hasWord(text: string, word: string): boolean {
  const escaped = word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`(?<![\\p{L}\\p{N}])${escaped}(?![\\p{L}\\p{N}])`, "u").test(text);
}

/** The user's own text names this company, in full or by its distinctive part, whatever the case or accents. */
export function namesCompany(text: string, company: string): boolean {
  return hasWord(fold(text), fold(companyCore(company)));
}

/** Split into what the user's own text names and what it doesn't, keeping the order. */
export function splitByNamed<T>(text: string, items: T[], nameOf: (item: T) => string): { named: T[]; unnamed: T[] } {
  const named = items.filter((item) => namesCompany(text, nameOf(item)));
  return { named, unnamed: items.filter((item) => !named.includes(item)) };
}
