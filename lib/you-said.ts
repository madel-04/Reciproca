// "You said..." about a survey answer makes it look as if the user had just typed it (#105). The
// prompt forbids it when a person is selected, but Claude still slips now and then, so the claim
// is taken out of the answer: the fact that follows stands on its own, whichever source it has.

/** "In your survey you said..." does say where it comes from. */
const NOT_SURVEY = String.raw`(?<!\bsurvey,? )`;

/** A claim that the user told us something, without saying it was in the survey. */
export const YOU_SAID = new RegExp(String.raw`${NOT_SURVEY}\byou (said|say|told us|mentioned|wrote)\b|\byour goal says\b`, "i");

/** The same at the start of a clause, where leaving it out leaves a whole sentence. */
const CLAIM = new RegExp(
  String.raw`(^|[.:;] |, (?:and|but|so) )(you (?:(?:said|say|told us|wrote) (?:that )?|mentioned that )|your goal says (?:that )?)(?!about\b|in\b|it\b|so\b|no\b|yes\b|this\b)([\p{L}\p{N}])`,
  "giu",
);

/** "You said your contacts are abroad." → "Your contacts are abroad." */
export function dropYouSaid(text: string): string {
  return text.replace(CLAIM, (_, before: string, claim: string, next: string) => before + (/^\p{Lu}/u.test(claim) ? next.toUpperCase() : next));
}
