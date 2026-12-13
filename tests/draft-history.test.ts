import { describe, expect, it } from "vitest";
import { doneTyping, handWritten, newDraft as startDraft, replaceDraft, translateDraft, typeDraft, undoDraft } from "@/lib/draft-history";

const newDraft = (text: string) => startDraft(text, "en");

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
    expect(d.past.map((v) => v.text)).toEqual(["Hi"]);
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

  it("remembers what they asked for in their own words, and undo forgets it with the text", () => {
    const d = replaceDraft(replaceDraft(newDraft("one"), "two", "Mention La casa de papel"), "three");
    expect(d.asked).toEqual(["Mention La casa de papel"]);
    expect(undoDraft(undoDraft(d)).asked).toEqual([]);
  });

  it("tells the sentences they typed from the ones Claude wrote", () => {
    const d = typeDraft(newDraft("Hi Ana. Can we talk?"), "Hi Ana. I worked on La casa de papel. Can we talk?");
    expect(handWritten(d)).toEqual(["I worked on La casa de papel."]);
    // After a rewrite, what Claude wrote is the new baseline.
    expect(handWritten(replaceDraft(d, "Hi Ana, I worked on La casa de papel: can we talk?"))).toEqual([]);
  });

  it("changes the language as one more version, and undo brings both back", () => {
    const d = translateDraft(newDraft("Hi Ana."), "Hola, Ana.", "es");
    expect(d).toMatchObject({ text: "Hola, Ana.", lang: "es" });
    expect(replaceDraft(d, "Hola.").lang).toBe("es");
    expect(undoDraft(d)).toEqual(newDraft("Hi Ana."));
  });

  it("still knows what they typed by hand after a change of language", () => {
    const typed = typeDraft(newDraft("Hi Ana. Can we talk?"), "Hi Ana. I worked on La casa de papel. Can we talk?");
    const d = translateDraft(typed, "Hola, Ana. Trabajé en La casa de papel. ¿Podemos hablar?", "es");
    expect(handWritten(d)).toEqual(["Trabajé en La casa de papel."]);
    // Split differently, there's no telling which sentence is theirs: keep them all.
    expect(handWritten(translateDraft(typed, "Hola, Ana, trabajé en La casa de papel. ¿Podemos hablar?", "es"))).toHaveLength(2);
    expect(handWritten(translateDraft(newDraft("Hi Ana."), "Hola, Ana.", "es"))).toEqual([]);
  });
});
