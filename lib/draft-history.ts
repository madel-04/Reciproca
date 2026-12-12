// The draft in the intro pop-up (#70) and the versions before it, so every change can be undone:
// Claude's rewrites and edits made by hand alike. Pure, the UI keeps it in state.
//
// Each version also remembers what the sender put into it, so that no later rewrite loses it:
// what they asked for in their own words, and the text Claude wrote (anything else in the draft
// they typed by hand). Undo takes both back with the text.

export type Version = {
  text: string;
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

export const newDraft = (text: string): Draft => ({ text, asked: [], byClaude: text, past: [], typing: false });

const version = ({ text, asked, byClaude }: Draft): Version => ({ text, asked, byClaude });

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
  return { text, asked: asked ? [...d.asked, asked] : d.asked, byClaude: text, past: [...d.past, version(d)], typing: false };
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
