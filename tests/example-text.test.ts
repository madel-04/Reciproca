import { describe, expect, it } from "vitest";
import { isOwnExample, isOwnText } from "@/lib/example-text";
import { DEMO_EXAMPLE, EXAMPLES } from "@/lib/examples";

const { goal, have } = DEMO_EXAMPLE;

describe("isOwnText", () => {
  it("is the user's own once they clear the example or write over it", () => {
    expect(isOwnText(goal, "")).toBe(true);
    expect(isOwnText(goal, "Find companies that would hire me as a junior lawyer in Madrid.")).toBe(true);
    expect(isOwnText(goal, "CEO")).toBe(true);
    for (const ex of EXAMPLES) expect(isOwnText(goal, ex.goal), ex.label).toBe(true);
  });

  it("is still the example after a small edit, a cut or an addition", () => {
    expect(isOwnText(goal, goal)).toBe(false);
    expect(isOwnText(goal, goal.replaceAll("Sevilla", "Málaga"))).toBe(false);
    expect(isOwnText(goal, goal.split(". ")[0])).toBe(false);
    expect(isOwnText(goal, `${goal} My target companies are Marenta Hoteles and Viventa.`)).toBe(false);
  });
});

describe("isOwnExample", () => {
  it("lets go of the person when either field is written over", () => {
    const filled = { goal: [goal], have: [have] };
    expect(isOwnExample(filled, { goal, have })).toBe(false);
    expect(isOwnExample(filled, { goal: "Open my own bakery in Girona", have })).toBe(true);
    expect(isOwnExample(filled, { goal, have: "Ten years as a pastry chef" })).toBe(true);
  });

  it("knows the example in the page's language too", () => {
    const translated = "Construir una red local en Sevilla para que mi carrera no dependa de una sola empresa";
    expect(isOwnExample({ goal: [goal, translated], have: [] }, { goal: translated, have: "" })).toBe(false);
  });

  it("keeps a person whose goal is typed live: nothing was filled in", () => {
    expect(isOwnExample({ goal: [], have: [] }, { goal: "Break into TV fiction", have: "" })).toBe(false);
  });
});
