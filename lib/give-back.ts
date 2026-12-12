// "Give before you ask": what the user can offer a candidate, decided in code.
//
// Both sides are closed multiple-choice survey answers, so the match is a fixed table:
// the user's P22 offer ("¿En qué podrías ayudar tú?") against the candidate's P10 goal
// ("¿Qué quieres conseguir con tu networking?"). Nothing is generated or paraphrased:
// the sentence is a template over those two answers, and when no pair fits the result
// is null. Never stretch a weak overlap into an offer.
import type { RawPersona } from "./types";

/** P22 options (what someone can help others with), as they appear in the kit. */
export type Offer =
  | "Invertir o asesorar a startups"
  | "Dar trabajo o encargos"
  | "Preparar entrevistas"
  | "Revisar CV, portfolio o perfil"
  | "Presentar a gente de mi red"
  | "Mentoría en mi campo";

/** P10 options (networking goals), as they appear in the kit. */
export type Goal =
  | "Cambiar de trabajo"
  | "Cambiar de sector"
  | "Conocer gente en mi ciudad"
  | "Encontrar mentor/a"
  | "Preparar entrevistas con alguien de dentro"
  | "Conseguir clientes"
  | "Levantar inversión"
  | "Encontrar cofundador/a o socios"
  | "Contratar talento"
  | "Volver al mercado laboral"
  | "Ganar visibilidad"
  | "Aprender de gente de mi sector"
  | "Encontrar proveedores o partners"
  | "Mudarme de ciudad o país";

/** Extra condition a pair needs beyond the two answers. */
type Condition = "same-area" | "same-city";

type Pair = { goal: Goal; when?: Condition };

/**
 * Which goals each offer genuinely serves. Offers are listed from most to least
 * specific; the first offer with a fitting goal wins.
 *
 * Mentoring needs care: every person in the kit offers "Mentoría en mi campo", so it
 * only counts when the candidate wants a mentor or to learn from their sector AND
 * that sector is the user's own area (otherwise "my field" doesn't help them).
 */
export const OFFER_TABLE: { offer: Offer; serves: Pair[] }[] = [
  {
    offer: "Invertir o asesorar a startups",
    serves: [{ goal: "Levantar inversión" }, { goal: "Encontrar cofundador/a o socios" }],
  },
  {
    offer: "Dar trabajo o encargos",
    serves: [{ goal: "Conseguir clientes" }, { goal: "Cambiar de trabajo" }, { goal: "Volver al mercado laboral" }],
  },
  {
    offer: "Preparar entrevistas",
    serves: [
      { goal: "Preparar entrevistas con alguien de dentro" },
      { goal: "Cambiar de trabajo" },
      { goal: "Volver al mercado laboral" },
    ],
  },
  {
    offer: "Revisar CV, portfolio o perfil",
    serves: [{ goal: "Cambiar de trabajo" }, { goal: "Volver al mercado laboral" }, { goal: "Cambiar de sector" }],
  },
  {
    offer: "Presentar a gente de mi red",
    serves: [
      { goal: "Conseguir clientes" },
      { goal: "Encontrar proveedores o partners" },
      { goal: "Encontrar cofundador/a o socios" },
      { goal: "Contratar talento" },
      { goal: "Ganar visibilidad" },
      { goal: "Conocer gente en mi ciudad", when: "same-city" },
    ],
  },
  {
    offer: "Mentoría en mi campo",
    serves: [
      { goal: "Encontrar mentor/a", when: "same-area" },
      { goal: "Aprender de gente de mi sector", when: "same-area" },
    ],
  },
];

/** All six P22 options, most specific first. */
export const OFFERS: Offer[] = OFFER_TABLE.map((o) => o.offer);

/** UI wording (English, neutral: no "her"/"his"). */
const OFFER_TEXT: Record<Offer, string> = {
  "Invertir o asesorar a startups": "Advise or invest in their startup",
  "Dar trabajo o encargos": "Offer them work or projects",
  "Preparar entrevistas": "Help them prepare for interviews",
  "Revisar CV, portfolio o perfil": "Review their CV, portfolio or profile",
  "Presentar a gente de mi red": "Introduce them to people in your network",
  "Mentoría en mi campo": "Mentor them in your field",
};

const GOAL_TEXT: Record<Goal, string> = {
  "Cambiar de trabajo": "change jobs",
  "Cambiar de sector": "change sector",
  "Conocer gente en mi ciudad": "meet people in their city",
  "Encontrar mentor/a": "find a mentor",
  "Preparar entrevistas con alguien de dentro": "prepare for interviews with an insider",
  "Conseguir clientes": "find clients",
  "Levantar inversión": "raise investment",
  "Encontrar cofundador/a o socios": "find a co-founder or partners",
  "Contratar talento": "hire people",
  "Volver al mercado laboral": "get back into work",
  "Ganar visibilidad": "gain visibility",
  "Aprender de gente de mi sector": "learn from people in their sector",
  "Encontrar proveedores o partners": "find suppliers or partners",
  "Mudarme de ciudad o país": "move to another city or country",
};

export type GiveBack = {
  /** Sentence for the UI and prompts, e.g. "Help them prepare for interviews: they want to change jobs." */
  text: string;
  /** The user's P22 answer it comes from. */
  offer: Offer;
  /** The candidate's P10 answer it serves. */
  goal: Goal;
};

const norm = (v: unknown) => String(v ?? "").normalize("NFC").trim();
const options = (v: unknown) =>
  norm(v)
    .split(";")
    .map((x) => x.trim())
    .filter(Boolean);

/**
 * What `me` can offer `them`, or null when nothing fits. Goals are taken in the order
 * the candidate listed them (their own priority), offers in OFFER_TABLE order.
 */
export function giveBackFor(me: RawPersona | undefined, them: RawPersona | undefined): GiveBack | null {
  if (!me || !them || me.id === them.id) return null;
  const myOffers = new Set(options(me.p22_puede_ayudar));
  const theirGoals = options(them.p10_objetivos);
  if (!myOffers.size || !theirGoals.length) return null;

  const holds = (when?: Condition) =>
    !when ||
    (when === "same-area" && norm(me.area) !== "" && norm(me.area) === norm(them.area)) ||
    (when === "same-city" && norm(me.ciudad) !== "" && norm(me.ciudad) === norm(them.ciudad));

  for (const { offer, serves } of OFFER_TABLE) {
    if (!myOffers.has(offer)) continue;
    for (const goal of theirGoals) {
      const pair = serves.find((p) => p.goal === goal);
      if (pair && holds(pair.when)) {
        return { offer, goal: pair.goal, text: `${OFFER_TEXT[offer]}: they want to ${GOAL_TEXT[pair.goal]}.` };
      }
    }
  }
  return null;
}

/** Score multiplier when the user can genuinely offer something: a nudge, never a match on its own. */
export const MUTUAL_BENEFIT_BONUS = 1.1;

/** Very common P22 answers — not enough alone for the Complementary skills lens (#77). */
export const WEAK_OFFERS: ReadonlySet<Offer> = new Set([
  "Preparar entrevistas",
  "Revisar CV, portfolio o perfil",
]);

const THEY_CAN: Record<Offer, string> = {
  "Invertir o asesorar a startups": "advise or invest in what you're building",
  "Dar trabajo o encargos": "offer you work or projects",
  "Preparar entrevistas": "help you prepare for interviews",
  "Revisar CV, portfolio o perfil": "review your CV, portfolio or profile",
  "Presentar a gente de mi red": "introduce you to people in their network",
  "Mentoría en mi campo": "mentor you in their field",
};

const YOU_CAN: Record<Offer, string> = {
  "Invertir o asesorar a startups": "advise or invest in their startup",
  "Dar trabajo o encargos": "offer them work or projects",
  "Preparar entrevistas": "help them prepare for interviews",
  "Revisar CV, portfolio o perfil": "review their CV, portfolio or profile",
  "Presentar a gente de mi red": "introduce them to people in your network",
  "Mentoría en mi campo": "mentor them in your field",
};

/**
 * Both directions of the exchange, or null if either side is missing.
 * One line for Complementary skills cards: what they bring and what you bring.
 */
export function exchangeLine(me: RawPersona | undefined, them: RawPersona | undefined): string | null {
  const theyHelp = giveBackFor(them, me); // their P22 × your P10
  const youHelp = giveBackFor(me, them); // your P22 × their P10
  if (!theyHelp || !youHelp) return null;
  return `They can ${THEY_CAN[theyHelp.offer]}; you can ${YOU_CAN[youHelp.offer]}.`;
}
