import { describe, expect, it } from "vitest";
import { applyGapEdits, isOwnGap, newOwnGapId } from "@/lib/gap-edits";
import type { Gap } from "@/lib/types";

const gaps: Gap[] = [
  { id: "g1", type: "access", title: "A way into schools", why: "They hire by referral." },
  { id: "g2", type: "skill", title: "Lesson planning", why: "You have never taught." },
];

describe("applyGapEdits", () => {
  it("returns untouched gaps as the same objects", () => {
    const out = applyGapEdits(gaps, {});
    expect(out[0]).toBe(gaps[0]);
    expect(out[1]).toBe(gaps[1]);
  });

  it("rewords a gap, keeping its id and type but not the old reason", () => {
    const [edited, other] = applyGapEdits(gaps, { g1: "  A way into hospitals " });
    expect(edited).toEqual({ id: "g1", type: "access", title: "A way into hospitals", why: "" });
    expect(other).toBe(gaps[1]);
  });

  it("falls back to the original when the title is emptied or typed back", () => {
    const out = applyGapEdits(gaps, { g1: "   ", g2: "Lesson planning " });
    expect(out[0]).toBe(gaps[0]);
    expect(out[1]).toBe(gaps[1]);
  });

  it("puts added gaps last, in the order they were added, and leaves blank ones untitled", () => {
    const out = applyGapEdits(gaps, { "own-1": "Someone who funds courses ", g1: "New", "own-2": " " });
    expect(out.map((g) => g.id)).toEqual(["g1", "g2", "own-1", "own-2"]);
    expect(out[2]).toEqual({ id: "own-1", type: "people", title: "Someone who funds courses", why: "" });
    expect(out[3].title).toBe("");
  });

  it("recognises the ids it hands out", () => {
    expect(isOwnGap(newOwnGapId())).toBe(true);
    expect(isOwnGap("g1")).toBe(false);
  });
});
