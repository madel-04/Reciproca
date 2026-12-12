import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getPersona, loadData } from "@/lib/data";
import { giveBackFor, OFFERS } from "@/lib/give-back";
import { ownOffers, ownOffersPrompt, ownPersona } from "@/lib/own-offers";

describe("your own profile's offers", () => {
  it("asks Claude only to pick from the survey's six offers, and only what the text says outright", () => {
    const p = ownOffersPrompt("Happy to review portfolios.");
    expect(OFFERS).toHaveLength(6);
    for (const o of OFFERS) expect(p.system).toContain(o);
    expect(p.system).toContain("only when the text says it outright");
    expect(p.system).toContain("When in doubt, leave it out");
    expect(p.user).toContain("Happy to review portfolios.");
  });

  it("gives the offer table what it needs: \"Why they might reply\" for someone who wants that help", () => {
    const you = ownPersona(["Revisar CV, portfolio o perfil"]);
    const { personas } = loadData();
    const wantsReview = personas.find((t) => /Cambiar de trabajo/.test(String(t.p10_objetivos)))!;
    expect(giveBackFor(you, getPersona(wantsReview.id))?.text).toBe("Review their CV, portfolio or profile: they want to change jobs.");
  });

  it("never claims an offer that needs your city or area, and has none without offers", () => {
    const mentor = ownPersona(["Mentoría en mi campo"]);
    const { personas } = loadData();
    expect(personas.every((t) => giveBackFor(mentor, t) === null)).toBe(true);
    expect(ownPersona([])).toBeUndefined();
  });

  describe("without an API key", () => {
    beforeEach(() => {
      vi.stubEnv("ANTHROPIC_API_KEY", "");
      vi.stubEnv("ANTHROPIC_AUTH_TOKEN", "");
    });
    afterEach(() => vi.unstubAllEnvs());

    it("finds no offers, so there is no chip rather than a guess", async () => {
      expect(await ownOffers("I can mentor and review CVs")).toEqual([]);
    });
  });
});
