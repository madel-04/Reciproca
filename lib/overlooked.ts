// The "You might be overlooking…" sentence, cut where its subject ends, so the screen can
// show who or what it is about in large type and the explanation below it.

export type Overlooked = {
  lead: string;
  /** Who or what is overlooked; empty when the sentence has no short subject to pull out. */
  what: string;
  /** The punctuation that followed it. */
  mark: string;
  rest: string;
};

const LEAD = "You might be overlooking ";
/** A longer subject is a whole clause, which reads better as plain text. */
const MAX_SUBJECT = 70;

/** Nothing is reworded: the parts joined back together are the original sentence. */
export function splitOverlooked(text: string): Overlooked {
  const whole = { lead: text, what: "", mark: "", rest: "" };
  if (!text.startsWith(LEAD)) return whole;
  const found = /^(.+?)(,|;|:| —| –) (.+)$/.exec(text.slice(LEAD.length));
  if (!found || found[1].length > MAX_SUBJECT) return whole;
  return { lead: LEAD, what: found[1], mark: found[2], rest: found[3] };
}
