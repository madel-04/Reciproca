import { describe, expect, it } from "vitest";
import { doneTyping, newDraft, replaceDraft, typeDraft, undoDraft } from "@/lib/draft-history";

describe("draft history", () => {
  it("undoes rewrites one at a time, back to the first version", () => {
    let d = replaceDraft(replaceDraft(newDraft("one"), "two"), "three");
    d = undoDraft(d);
    expect(d.text).toBe("two");
    d = undoDraft(d);
    expect(d).toEqual(newDraft("one"));
    expect(undoDraft(d)).toEqual(d);
  });

  it("undoes a run of typing in one go", () => {
    const d = typeDraft(typeDraft(typeDraft(newDraft("Hi"), "Hi S"), "Hi Sa"), "Hi Sara");
    expect(d.past).toEqual(["Hi"]);
    expect(undoDraft(d)).toEqual(newDraft("Hi"));
  });

  it("counts a later edit as another change", () => {
    const d = typeDraft(doneTyping(typeDraft(newDraft("a"), "ab")), "abc");
    expect(undoDraft(d).text).toBe("ab");
    expect(undoDraft(undoDraft(d)).text).toBe("a");
  });

  it("gives the edit made by hand back when the rewrite after it is undone", () => {
    const edited = typeDraft(newDraft("a"), "a, by hand");
    const d = replaceDraft(edited, "rewritten");
    expect(undoDraft(d).text).toBe("a, by hand");
    expect(undoDraft(undoDraft(d)).text).toBe("a");
  });

  it("keeps no version when nothing changed", () => {
    expect(typeDraft(typeDraft(newDraft("a"), "ab"), "a")).toEqual(newDraft("a"));
    expect(replaceDraft(newDraft("a"), "a")).toEqual(newDraft("a"));
  });
});
