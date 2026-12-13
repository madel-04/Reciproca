// The draft in the intro pop-up (#70) and the versions before it, so every change can be undone:
// Claude's rewrites and edits made by hand alike. Pure, the UI keeps it in state.
//
// Each version also remembers what the sender put into it, so that no later rewrite loses it:
// what they asked for in their own words, and the text Claude wrote (anything else in the draft
// they typed by hand). Undo takes both back with the text, and the language it was in.
import type { SiteLang } from "./site-language";

export type Version = {
  text: string;
  /** The language the message is in: the page's at first, then whichever they pick for it. */
  lang: SiteLang;
  /** The changes they asked for in their own words, oldest first (not the one-click shortcuts). */
  asked: string[];
  /** The draft as Claude, or the demo, last left it: anything else in `text` is theirs. */
  byClaude: string;
};

export type Draft = Version & {
  /** Earlier versions, oldest first. */
  past: Version[];
  /** They are typing: until they leave the text, it all counts as one change. */
  typing: boolean;
};

export const newDraft = (text: string, lang: SiteLang): Draft => ({ text, lang, asked: [], byClaude: text, past: [], typing: false });

const version = ({ text, lang, asked, byClaude }: Draft): Version => ({ text, lang, asked, byClaude });

/** An edit by hand. The version from before they started typing is what undo goes back to. */
export function typeDraft(d: Draft, text: string): Draft {
  if (text === d.text) return d;
  if (!d.typing) return { ...d, text, past: [...d.past, version(d)], typing: true };
  // Typed and deleted again: nothing changed, so there is nothing to undo.
  const before = d.past.at(-1);
  if (before && text === before.text) return { ...before, past: d.past.slice(0, -1), typing: false };
  return { ...d, text };
}

/** They left the text: the next edit is a change of its own. */
export const doneTyping = (d: Draft): Draft => (d.typing ? { ...d, typing: false } : d);

/** Claude's rewrite takes the place of the draft. `asked`: the change in their own words, if they typed one. */
export function replaceDraft(d: Draft, text: string, asked?: string): Draft {
  if (text === d.text) return doneTyping(d);
  return { text, lang: d.lang, asked: asked ? [...d.asked, asked] : d.asked, byClaude: text, past: [...d.past, version(d)], typing: false };
}

export function undoDraft(d: Draft): Draft {
  const before = d.past.at(-1);
  return before === undefined ? d : { ...before, past: d.past.slice(0, -1), typing: false };
}

/** Sentences and lines, for telling apart what they typed from what Claude wrote. */
const pieces = (text: string) =>
  text
    .split(/\n+|(?<=[.!?…])\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 2);

/** What they typed into the draft themselves: the sentences Claude didn't write. */
export function handWritten(d: Pick<Version, "text" | "byClaude">): string[] {
  const claude = new Set(pieces(d.byClaude));
  return pieces(d.text).filter((s) => !claude.has(s));
}

/**
 * The same draft in another language. What they typed by hand is still theirs: their sentences are
 * found by their place in the text, and if the translation split it differently, all of it counts.
 */
export function translateDraft(d: Draft, text: string, lang: SiteLang): Draft {
  const before = pieces(d.text);
  const theirs = new Set(handWritten(d));
  const after = pieces(text);
  const byClaude = !theirs.size ? text : after.length !== before.length ? "" : after.filter((_, i) => !theirs.has(before[i])).join("\n");
  return { text, lang, asked: d.asked, byClaude, past: [...d.past, version(d)], typing: false };
}
