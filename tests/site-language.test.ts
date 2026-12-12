import { describe, expect, it } from "vitest";
import { VOICE_LANGS } from "@/lib/dictation";
import { introPrompt, reconnectPrompt } from "@/lib/engine";
import { browserLang, isSiteLang, SITE_LANGS, siteLangOf, voiceLangFor, writeIn } from "@/lib/site-language";

describe("site language", () => {
  it("has one page language for each voice language, and maps both ways", () => {
    expect(SITE_LANGS).toHaveLength(VOICE_LANGS.length);
    for (const l of SITE_LANGS) expect(siteLangOf(voiceLangFor(l))).toBe(l);
    expect(voiceLangFor("en")).toBe("en-US");
  });

  it("starts in the browser's language: the first one it speaks, else English", () => {
    expect(browserLang(["fr-FR", "en-US"])).toBe("fr");
    expect(browserLang(["pt-BR"])).toBe("pt");
    expect(browserLang(["CA"])).toBe("ca");
    expect(browserLang(["de-DE", "it-IT"])).toBe("it");
    expect(browserLang(["de-DE", "ja"])).toBe("en");
    expect(browserLang([])).toBe("en");
  });

  it("accepts only the languages it knows", () => {
    expect(isSiteLang("fr")).toBe(true);
    expect(isSiteLang("de")).toBe(false);
    expect(isSiteLang(undefined)).toBe(false);
    expect(writeIn("ca")).toBe("Catalan");
  });
});

describe("drafts follow the page language", () => {
  // R001 answered the survey in Spanish.
  it("writes in the persona's survey language when the page sends none", () => {
    expect(introPrompt({ personaId: "R001", matchId: "R048" }).system).toContain("Write in Spanish.");
  });

  it("writes in the page language when one is picked", () => {
    expect(introPrompt({ personaId: "R001", matchId: "R048", lang: "en" }).system).toContain("Write in English.");
    expect(introPrompt({ personaId: "R001", matchId: "R048", lang: "fr" }).system).toContain("Write in French.");
    expect(reconnectPrompt({ personaId: "R001", matchId: "R061", mode: "reconnect", lang: "it" }).system).toContain("Write in Italian.");
  });

  it("ends the brief with the language, so the Spanish facts above don't pull the draft back", () => {
    const intro = introPrompt({ personaId: "R001", matchId: "R048", lang: "fr" }).user;
    expect(intro.trimEnd().split("\n").at(-1)).toMatch(/^Language: write the whole message in French/);
    const reconnect = reconnectPrompt({ personaId: "R001", matchId: "R061", mode: "reconnect", lang: "fr" }).user;
    expect(reconnect.trimEnd().split("\n").at(-1)).toMatch(/^Language: write the whole message in French/);
  });

  it("writes in English with no persona and no page language", () => {
    expect(introPrompt({ matchId: "R048" }).system).toContain("Write in English.");
  });
});
