// Your own profile (no persona picked): what you can offer others, read from what you wrote in
// "What do you already have?", so cards can show "Why they might reply" for you too.
// Claude only picks which of the survey's six offers (lib/give-back.ts) the text states outright;
// the offer itself still comes from the fixed table, never from generated text.
import { z } from "zod";
import { cached } from "./cache";
import { askJSON, hasApiKey } from "./claude";
import { OFFERS, type Offer } from "./give-back";
import type { RawPersona } from "./types";

const Out = z.object({ offers: z.array(z.enum(OFFERS as [Offer, ...Offer[]])) });

/** The prompt (pure, for tests). */
export function ownOffersPrompt(have: string): { system: string; user: string } {
  return {
    system: `Someone described what they already have: experience, skills, contacts. Decide which of these ways of helping others they say they can offer:
${OFFERS.map((o) => `- ${o}`).join("\n")}
Pick one only when the text says it outright: they offer it, or they say they are happy to do it, or they clearly do it as part of their work (e.g. "I hire freelancers" is "Dar trabajo o encargos"). Having a network is not offering to introduce people; being experienced is not offering to mentor.
When in doubt, leave it out. An empty list is a good answer. The text may be in any language.`,
    user: JSON.stringify({ have }),
  };
}

/** The offers their own words support, or none (no text, no API key, or Claude failed). */
export async function ownOffers(have: string): Promise<Offer[]> {
  const text = have.trim();
  if (!text || !hasApiKey()) return [];
  try {
    const { value } = await cached("own-offers", { have: text }, async () => (await askJSON(Out, { ...ownOffersPrompt(text), maxTokens: 1000 })).offers);
    return [...new Set(value)];
  } catch (err) {
    console.error(err);
    return []; // no chip rather than no results
  }
}

/**
 * You, as far as the offer table needs to know: your offers and nothing else. No city, area or
 * goals, so the pairs that need the same city or area, and the two-way exchange, never apply.
 */
export function ownPersona(offers: Offer[]): RawPersona | undefined {
  if (!offers.length) return undefined;
  return { id: "you", nombre_ficticio: "", ciudad: "", sector: "", area: "", rol_actual: "", p22_puede_ayudar: offers.join(";") };
}
