// The draft in the intro pop-up (#70) and the versions before it, so every change can be undone:
// Claude's rewrites and edits made by hand alike. Pure, the UI keeps it in state.

export type Draft = {
  text: string;
  /** Earlier versions, oldest first. */
  past: string[];
  /** They are typing: until they leave the text, it all counts as one change. */
  typing: boolean;
};

export const newDraft = (text: string): Draft => ({ text, past: [], typing: false });

/** An edit by hand. The version from before they started typing is what undo goes back to. */
export function typeDraft(d: Draft, text: string): Draft {
  if (text === d.text) return d;
  if (!d.typing) return { text, past: [...d.past, d.text], typing: true };
  // Typed and deleted again: nothing changed, so there is nothing to undo.
  if (text === d.past.at(-1)) return { text, past: d.past.slice(0, -1), typing: false };
  return { ...d, text };
}

/** They left the text: the next edit is a change of its own. */
export const doneTyping = (d: Draft): Draft => (d.typing ? { ...d, typing: false } : d);

/** Claude's rewrite takes the place of the draft. */
export function replaceDraft(d: Draft, text: string): Draft {
  return text === d.text ? doneTyping(d) : { text, past: [...d.past, d.text], typing: false };
}

export function undoDraft(d: Draft): Draft {
  const text = d.past.at(-1);
  return text === undefined ? d : { text, past: d.past.slice(0, -1), typing: false };
}
