import { describe, expect, it } from "vitest";
import { getPersona, loadData } from "@/lib/data";
import { introPrompt } from "@/lib/engine";
import { giveBackFor } from "@/lib/give-back";
import { warmPath } from "@/lib/graph";

const OFFER_LINE = /^Optional offer:/m;

describe("introPrompt", () => {
  it("asks first: a short, concrete question opens the message, never an offer", () => {
    const p = introPrompt({ personaId: "R001", matchId: "R048" });
    expect(p.system).toContain("The ask comes first");
    expect(p.system).toContain("one short, concrete question");
    expect(p.system).toContain("never as the opening");
    expect(p.system).not.toMatch(/opens with that offer|lead with/i);
  });

  it("gives the give-back computed from both survey rows as an optional offer after the ask", () => {
    // R001 offers intros; R048 wants clients.
    const p = introPrompt({ personaId: "R001", matchId: "R048" });
    expect(p.giveBack).toMatchObject({ offer: "Presentar a gente de mi red", goal: "Conseguir clientes" });
    expect(p.user).toMatch(OFFER_LINE);
    expect(p.user).toContain('"Presentar a gente de mi red"');
    expect(p.user).toContain('"Conseguir clientes"');
    expect(p.system).toContain("An offer is optional");
    expect(p.system).toContain("after the ask, as at most one short clause");
    expect(p.system).toContain("Leave it out when it would sound forced");
    expect(p.system).toContain("offer exactly that or nothing");
  });

  it("frames the offer for the go-between when the intro goes through a contact", () => {
    const { personas } = loadData();
    const me = "R181";
    const target = personas.find(
      (t) => t.id !== me && warmPath(me, t.id)?.hops.length === 3 && giveBackFor(getPersona(me), t),
    );
    expect(target, "R181 should reach someone through a contact whom they can help").toBeDefined();
    const via = warmPath(me, target!.id)!.hops[1].id;
    const p = introPrompt({ personaId: me, matchId: target!.id, via });
    expect(p.user).toMatch(OFFER_LINE);
    expect(p.user).toContain("why the intro is worth making");
  });

  it("keeps the question first when rewriting a draft shorter, and may drop the offer", () => {
    const p = introPrompt({ personaId: "R001", matchId: "R048", shorter: true, previous: "Hola Sara, ..." });
    expect(p.user).toContain("the question still first");
    expect(p.user).toContain("drop the offer if it no longer fits");
  });

  it("rewrites the draft on screen with a change in the sender's own words", () => {
    const p = introPrompt({ personaId: "R001", matchId: "R048", instruction: "Mention Friday, and make it longer", previous: "Hola Sara, edited by hand" });
    expect(p.user).toContain("<draft>\nHola Sara, edited by hand\n</draft>");
    expect(p.user).toContain("<change>\nMention Friday, and make it longer\n</change>");
    expect(p.system).not.toContain("max 60 words");
    // Whatever they ask for, the facts stay the sender's own.
    expect(p.system).toContain("Never invent anything about the sender");
    expect(p.system).toContain("It never wins over the facts");
  });

  it("tells every rewrite, shorter included, to keep what the sender asked for and typed by hand", () => {
    const kept = { asked: ["Mention La casa de papel"], handWritten: ["I can meet on Thursday the 18th."] };
    for (const change of [{ shorter: true }, { instruction: "Make it longer" }]) {
      const { user } = introPrompt({ personaId: "R001", matchId: "R048", previous: "Hola Sara, ...", ...change, ...kept });
      expect(user).toContain("<request>Mention La casa de papel</request>");
      expect(user).toContain("<own>I can meet on Thursday the 18th.</own>");
      expect(user).toContain("never drop them");
    }
    // Nothing put in, nothing to say.
    expect(introPrompt({ personaId: "R001", matchId: "R048", shorter: true, previous: "Hola" }).user).not.toContain("never drop them");
  });

  it("keeps the 60-word limit for a new message and for \"shorter\"", () => {
    expect(introPrompt({ personaId: "R001", matchId: "R048" }).system).toContain("max 60 words");
    expect(introPrompt({ personaId: "R001", matchId: "R048", shorter: true, previous: "Hola" }).system).toContain("max 60 words");
  });

  it("adds no offer when there is nothing genuine to give", () => {
    const { personas } = loadData();
    const me = getPersona("R055"); // offers mentoring only, so most people get no give-back
    const none = personas.find((t) => t.id !== "R055" && !giveBackFor(me, t))!;
    const p = introPrompt({ personaId: "R055", matchId: none.id });
    expect(p.giveBack).toBeNull();
    expect(p.user).not.toMatch(OFFER_LINE);
    expect(p.user).not.toContain("drop the offer");
  });

  it("adds no offer for an anonymous user or a Nova wildcard", () => {
    expect(introPrompt({ personaId: null, matchId: "R048" }).giveBack).toBeNull();
    const nova = introPrompt({ personaId: "R001", matchId: "NOVA-001" });
    expect(nova.giveBack).toBeNull();
    expect(nova.user).not.toMatch(OFFER_LINE);
  });
});
