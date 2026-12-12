import { describe, expect, it } from "vitest";
import { getPersona, loadData } from "@/lib/data";
import { introPrompt } from "@/lib/engine";
import { giveBackFor } from "@/lib/give-back";
import { warmPath } from "@/lib/graph";

const OFFER_LINE = /^Offer to lead with:/m;

describe("introPrompt", () => {
  it("leads a direct message with the give-back computed from both survey rows", () => {
    // R001 offers intros; R048 wants clients.
    const p = introPrompt({ personaId: "R001", matchId: "R048" });
    expect(p.giveBack).toMatchObject({ offer: "Presentar a gente de mi red", goal: "Conseguir clientes" });
    expect(p.user).toMatch(OFFER_LINE);
    expect(p.user).toContain('"Presentar a gente de mi red"');
    expect(p.user).toContain('"Conseguir clientes"');
    expect(p.system).toContain("opens with that offer");
    expect(p.system).toContain("Offer exactly that and nothing more");
    // The offer comes before the rest of the brief's facts.
    expect(p.user.indexOf("Offer to lead with")).toBeLessThan(p.user.indexOf("What makes"));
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

  it("keeps the offer at the start when rewriting a draft shorter", () => {
    const p = introPrompt({ personaId: "R001", matchId: "R048", shorter: true, previous: "Hola Sara, ..." });
    expect(p.user).toContain("still opening with the offer");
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
    expect(p.user).not.toContain("still opening with the offer");
  });

  it("adds no offer for an anonymous user or a Nova wildcard", () => {
    expect(introPrompt({ personaId: null, matchId: "R048" }).giveBack).toBeNull();
    const nova = introPrompt({ personaId: "R001", matchId: "NOVA-001" });
    expect(nova.giveBack).toBeNull();
    expect(nova.user).not.toMatch(OFFER_LINE);
  });
});
