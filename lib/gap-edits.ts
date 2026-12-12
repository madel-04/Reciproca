// The user's changes to the gaps Claude found (Gaps screen): reworded titles, and gaps of their own.
import type { Gap } from "./types";

/**
 * Gap id → the title as the user typed it. Claude's gaps stay untouched, so undoing an edit
 * is deleting its entry. An entry with an own-gap id is a gap the user added.
 */
export type GapEdits = Record<string, string>;

export const MAX_GAP_TITLE = 140;

const OWN = "own-";
export const isOwnGap = (id: string) => id.startsWith(OWN);
export const newOwnGapId = () => `${OWN}${Date.now()}`;

/**
 * Claude's gaps with the user's edits applied, then the gaps they added.
 * - An untouched gap (or one whose title was emptied) comes back as the same object.
 * - A reworded gap loses its "why": that explained the old title, and it counts in the matching.
 * - An added gap that is still blank has an empty title: skip it when counting or sending.
 */
export function applyGapEdits(gaps: Gap[], edits: GapEdits): Gap[] {
  return [
    ...gaps.map((g) => {
      const title = edits[g.id]?.trim();
      return !title || title === g.title ? g : { ...g, title, why: "" };
    }),
    // Closing a gap always goes through someone, so an added one is a "people" gap: the matching
    // then also looks for its words in who a person is, not only in what they offer.
    ...Object.entries(edits)
      .filter(([id]) => isOwnGap(id))
      .map(([id, title]): Gap => ({ id, type: "people", title: title.trim(), why: "" })),
  ];
}
