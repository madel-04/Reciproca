import fs from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { bundleTexts, draftTexts, exampleTexts, uniqueTexts } from "@/lib/demo-texts";
import { demoPath } from "@/lib/data";
import { DEMO_PERSONAS } from "@/lib/examples";
import { MESSAGES } from "@/lib/i18n";
import { gapsSteps, introSteps } from "@/lib/loading-copy";
import { SITE_LANGS } from "@/lib/site-language";
import { savedPath, translateTexts } from "@/lib/translate";
import type { DemoBundle } from "@/lib/types";

const bundles = DEMO_PERSONAS.map((id) => JSON.parse(fs.readFileSync(demoPath(id)!, "utf8")) as DemoBundle);
const others = SITE_LANGS.filter((l) => l !== "en");

describe("interface text", () => {
  it("is written in every page language, not left in English", () => {
    for (const lang of others) {
      const t = MESSAGES[lang];
      expect(t.goal.hero, lang).not.toBe(MESSAGES.en.goal.hero);
      expect(t.page.title, lang).not.toBe(MESSAGES.en.page.title);
      expect(t.universe.lenses.other, lang).not.toBe(MESSAGES.en.universe.lenses.other);
      expect(t.intro.yourDraft, lang).not.toBe(MESSAGES.en.intro.yourDraft);
    }
  });

  it("says the loading steps in the page language", () => {
    expect(gapsSteps({ persona: true }, MESSAGES.es.loading)).toContain(MESSAGES.es.loading.checkingSurvey);
    expect(introSteps({ target: "Irene C." }, MESSAGES.fr.loading)).toEqual(["Rédaction de ton message à Irene C.…"]);
  });
});

describe("demo translations (data/i18n, npm run translate-demo)", () => {
  it.each(others)("cover everything the demo shows in %s", (lang) => {
    const table = JSON.parse(fs.readFileSync(savedPath(lang), "utf8")) as Record<string, string>;
    const texts = uniqueTexts([...exampleTexts(), ...bundles.flatMap((b) => bundleTexts(b, { intros: b.introLang !== lang }))]);
    const missing = texts.filter((t) => !table[t]?.trim());
    expect(missing, "run npm run translate-demo").toEqual([]);
  });

  it("have the saved drafts in English, for an English page", async () => {
    const drafts = bundles.filter((b) => b.introLang !== "en").flatMap(draftTexts);
    expect(drafts.length).toBeGreaterThan(0);
    const english = await translateTexts(drafts, "en");
    drafts.forEach((d, i) => expect(english[i], "run npm run translate-demo").not.toBe(d));
  });

  it("include the saved drafts only for languages they aren't written in", () => {
    const draft = Object.values(bundles[0].intros)[0].message;
    expect(JSON.parse(fs.readFileSync(savedPath("fr"), "utf8"))[draft]).toBeTruthy();
    expect(JSON.parse(fs.readFileSync(savedPath(bundles[0].introLang), "utf8"))[draft]).toBeUndefined();
  });
});

describe("translateTexts", () => {
  // No Claude here: only what is saved.
  beforeEach(() => {
    vi.stubEnv("ANTHROPIC_API_KEY", "");
    vi.stubEnv("ANTHROPIC_AUTH_TOKEN", "");
  });
  afterEach(() => vi.unstubAllEnvs());

  it("leaves English as it is", async () => {
    expect(await translateTexts(["Hello"], "en")).toEqual(["Hello"]);
  });

  it("says so when a text must be translated and can't be", async () => {
    const { POST } = await import("@/app/api/localize/route");
    const ask = (must: boolean) =>
      POST(new Request("http://x/api/localize", { method: "POST", body: JSON.stringify({ lang: "fr", texts: ["A draft nobody has translated"], must }) }));
    expect((await ask(false)).status).toBe(200);
    expect((await ask(true)).status).toBe(503);
  });

  it("uses the saved translations without Claude, and keeps a text nobody has translated", async () => {
    const known = bundles[0].gaps.gaps[0].title;
    const [saved, unknown] = await translateTexts([known, "A text nobody has translated"], "fr");
    expect(saved).not.toBe(known);
    expect(saved.trim()).not.toBe("");
    expect(unknown).toBe("A text nobody has translated");
  });
});
