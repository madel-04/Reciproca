// Is the text in a field still the example a person filled in, or the user's own? Someone who
// picks Marisol and then types their own goal over hers must not get her survey and contacts (#105).

/** Words that say something: lower case, no accents, without the short ones every text shares. */
const words = (text: string) =>
  new Set(
    text
      .normalize("NFD")
      .replace(/\p{M}/gu, "")
      .toLowerCase()
      .split(/[^\p{L}\p{N}]+/u)
      .filter((w) => w.length > 3),
  );

const share = (part: Set<string>, whole: Set<string>) => (part.size ? [...part].filter((w) => whole.has(w)).length / part.size : 0);

/**
 * True once the example has been cleared or written over. Trimming it, rewording part of it or
 * adding to it keeps it the example: either most of the text comes from it, or most of it is still there.
 */
export function isOwnText(example: string, now: string): boolean {
  if (!example.trim() || now === example) return false;
  if (!now.trim()) return true;
  const was = words(example);
  const is = words(now);
  return share(is, was) < 0.5 && share(was, is) < 0.5;
}

/** What an example put in the two fields: the English text and, once it arrives, its translation. */
export type Filled = { goal: string[]; have: string[] };

/** Either field is now the user's own. Nothing filled in (a goal typed live for a person) never is. */
export function isOwnExample(filled: Filled, now: { goal: string; have: string }): boolean {
  const own = (versions: string[], text: string) => versions.length > 0 && versions.every((v) => isOwnText(v, text));
  return own(filled.goal, now.goal) || own(filled.have, now.have);
}
