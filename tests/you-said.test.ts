import { describe, expect, it } from "vitest";
import { dropYouSaid } from "@/lib/you-said";

describe("dropYouSaid", () => {
  it("leaves the fact without the claim", () => {
    expect(dropYouSaid("You said work in architecture goes through contacts, not job boards.")).toBe(
      "Work in architecture goes through contacts, not job boards.",
    );
    expect(dropYouSaid("You told us that hiring never reaches a portal.")).toBe("Hiring never reaches a portal.");
    expect(dropYouSaid("You want peers here, but you said your contacts are abroad.")).toBe("You want peers here, but your contacts are abroad.");
    expect(dropYouSaid("Your goal says you want to meet architects.")).toBe("You want to meet architects.");
  });

  it("keeps what says it comes from the survey, and anything it can't cut cleanly", () => {
    for (const text of [
      "In your survey you said your contacts are abroad.",
      "In your survey, you said your contacts are abroad.",
      "You mentioned a former boss.",
      "You told us about a former boss.",
      "Your goal is to meet people, and your survey says nobody hires openly.",
    ])
      expect(dropYouSaid(text)).toBe(text);
  });
});
