import { describe, expect, it } from "vitest";
import { splitOverlooked } from "@/lib/overlooked";

describe("splitOverlooked", () => {
  it("pulls out the person and keeps the explanation", () => {
    expect(splitOverlooked("You might be overlooking Rocío A., who used to work at Lofasol, and could help.")).toEqual({
      lead: "You might be overlooking ",
      what: "Rocío A.",
      mark: ",",
      rest: "who used to work at Lofasol, and could help.",
    });
  });

  it("splits at a dash too", () => {
    const { what, mark, rest } = splitOverlooked("You might be overlooking your mentoring — people would pay for it.");
    expect([what, mark, rest]).toEqual(["your mentoring", " —", "people would pay for it."]);
  });

  it("leaves the sentence whole when there is no short subject", () => {
    const long = `You might be overlooking ${"a very long clause ".repeat(6)}, which goes on.`;
    for (const text of ["You might be overlooking your own newsletter.", "Rocío A., who left, could help.", long]) {
      expect(splitOverlooked(text)).toEqual({ lead: text, what: "", mark: "", rest: "" });
    }
  });
});
