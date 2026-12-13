// Checks what Claude wrote for companies the user never named (#105). Server-only: used by the
// tests on the demo bundles, scripts/build-demo.ts and scripts/check-companies.ts.
import { companyCore, hasWord, namesCompany } from "./company-names";
import { getProfile, loadData, personaContext } from "./data";
import { gapsPrompt } from "./engine";
import type { DemoBundle } from "./types";

type Written = Pick<DemoBundle, "goal" | "have"> & { personaId: string | null };
type Found = Written & Pick<DemoBundle, "gaps"> & Partial<Pick<DemoBundle, "matches" | "intros">>;

/** "You said...", unless it is "in your survey you said...": mostly survey answers passed off as what they typed. */
const YOU_SAID = /(?<!\bsurvey,? )\byou (said|say|told us|mentioned|wrote)\b|\byour goal says\b/i;

/** Claims that the user told us about the companies they want to reach. */
const THEIR_TARGETS = /\byour\b[^.]{0,20}\btarget (compan|list|employer)/i;

/**
 * Capitals that aren't a name we would have to find in the data: abbreviations, trade terms, places
 * and languages in English. Add to it when a check stops at a word that isn't a company.
 */
const NOT_A_COMPANY = new Set(
  `I I'm I'd I've CV CVs PM PMs HR UX US UK EU TV AI IT KPI KPIs SEO SQL MBA RevPAR ADR Excel Python LinkedIn WhatsApp Spain Spanish English Catalan Catalonia Andalusia Andalucía
  Andalusian Seville Galicia Galician Basque Europe European Latin America American`.split(/\s+/),
);

/** Capitalised words in the middle of a sentence that are neither in `given` nor known not to be companies. */
export function unknownNames(text: string, given: string): string[] {
  const found = text.matchAll(/(?<=[\p{Ll}\p{N},;:)] )\p{Lu}[\p{L}\p{N}'&-]+/gu);
  // "Spain-based" is Spain; a name with a hyphen of its own is checked by its parts.
  const words = [...found].flatMap((m) => m[0].replace(/'s$/, "").split("-")).filter((w) => /^\p{Lu}./u.test(w));
  return [...new Set(words)].filter(
    (word) => !NOT_A_COMPANY.has(word) && !namesCompany(given, word),
  );
}

/** One text on screen: which companies in it are neither the user's own words nor say where they come from. */
export function textProblems(text: string, opts: { written: string; targets: string[]; given: string }): string[] {
  const { written, targets, given } = opts;
  const problems: string[] = [];
  const saysSurvey = /\bsurvey\b/i.test(text);
  for (const { nombre } of loadData().companies.values()) {
    // "Hospital público · Madrid" is a description, not a name. Case counts: "Meridiano" isn't "meridiano".
    if (nombre.includes("·") || !hasWord(text, companyCore(nombre)) || namesCompany(written, nombre)) continue;
    if (targets.includes(nombre)) {
      if (!saysSurvey) problems.push(`${nombre} comes from the survey, and the text doesn't say so`);
    } else if (!namesCompany(given, nombre)) problems.push(`${nombre} is in neither the user's text nor the data`);
  }
  if (THEIR_TARGETS.test(text) && !saysSurvey && !targets.some((name) => namesCompany(written, name)))
    problems.push("speaks of the user's target companies, and they named none");
  return problems;
}

/** Every problem in a search or a demo bundle, as "where: what (text)". */
export function companyProblems(found: Found): string[] {
  const { goal, have, personaId, gaps, matches = {}, intros = {} } = found;
  const written = `${goal}\n${have}`;
  const targets = personaId ? (getProfile(personaId)?.target_companies ?? []).map((c) => c.name) : [];
  const facts = gapsPrompt({ goal, have, personaId }).user;
  const problems: string[] = [];
  const check = (where: string, text: string, given: string) =>
    problems.push(...textProblems(text, { written, targets, given }).map((p) => `${where}: ${p} (${text})`));

  // A card shows its title and its "why" together, so either can say where a company comes from.
  const gapTexts = gaps.gaps.map((g) => `${g.title}. ${g.why}`);
  // Only here: the other texts are about real people, whose lives name many other things.
  for (const [where, text] of [...gapTexts.map((t, i) => [`gap ${i + 1}`, t]), ["overlooked", gaps.overlooked]]) {
    check(where, text, facts);
    if (personaId && YOU_SAID.test(text)) problems.push(`${where}: says "you said" without saying it was in the survey (${text})`);
    for (const name of unknownNames(text, facts)) problems.push(`${where}: "${name}" is in neither the user's text nor the data (${text})`);
  }

  const about = (id: string) => `${facts}\n${gapTexts.join("\n")}\n${JSON.stringify(getProfile(id) ?? "")}\n${personaContext(id)}`;
  for (const [lens, result] of Object.entries(matches))
    for (const m of result?.matches ?? []) check(`${lens} ${m.name}`, m.why, about(m.id));
  for (const [id, intro] of Object.entries(intros)) {
    check(`intro ${id}`, intro.message, about(id));
    check(`shorter intro ${id}`, intro.shorter, about(id));
  }
  return problems;
}
