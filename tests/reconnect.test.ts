import { describe, expect, it } from "vitest";
import { loadData } from "@/lib/data";
import { introPrompt, reconnectPrompt } from "@/lib/engine";
import { contactsOf, doorsToCompanies, isDormant, neighbours, warmPath } from "@/lib/graph";
import { getProfile } from "@/lib/data";
import type { Relation } from "@/lib/types";

const tie = (f: Partial<Relation>): Relation => ({
  persona_a: "A",
  persona_b: "B",
  tipo_relacion: "Compañeros/as de estudios",
  contexto: "Estudios de arquitectura",
  desde: 2013,
  ultimo_contacto: "Hace más de 3 años",
  cercania: "Media",
  confianza_para_pedir_ayuda: "Quizá",
  ...f,
});

describe("isDormant", () => {
  it("is a trusted, close tie with no contact for over a year", () => {
    expect(isDormant(tie({}))).toBe(true);
    expect(isDormant(tie({ ultimo_contacto: "Hace 1-3 años", confianza_para_pedir_ayuda: "Sí", cercania: "Fuerte" }))).toBe(true);
  });

  it("needs all three: trust, closeness and an old last contact", () => {
    expect(isDormant(tie({ confianza_para_pedir_ayuda: "No" }))).toBe(false);
    expect(isDormant(tie({ cercania: "Débil" }))).toBe(false);
    expect(isDormant(tie({ ultimo_contacto: "Hace 6-12 meses" }))).toBe(false);
  });

  it("finds 13 dormant ties in the kit, none of them hidden", () => {
    const dormant = loadData().relations.filter(isDormant);
    expect(dormant).toHaveLength(13);
    expect(dormant.some((r) => r.hidden)).toBe(false);
  });
});

describe("dormant flags in API data", () => {
  it("flags Marisol's tie to Rocío A. on her contacts, her path and her door", () => {
    expect(contactsOf("R001").find((c) => c.id === "R061")?.dormant).toBe(true);
    expect(contactsOf("R001").find((c) => c.id === "R060")?.dormant).toBeUndefined();
    expect(warmPath("R001", "R061")!.hops[1].dormant).toBe(true);
    const me = getProfile("R001")!;
    const door = doorsToCompanies("R001", me.target_companies.map((c) => c.id))[0];
    expect(door.path.hops[1]).toMatchObject({ id: "R061", dormant: true });
  });

  it("flags nothing for Sergio, whose trusted ties are all recent", () => {
    expect(contactsOf("R076").some((c) => c.dormant)).toBe(false);
  });
});

describe("reconnectPrompt", () => {
  it("reconnects without asking: shared history, last contact, no offer and no goals", () => {
    const p = introPrompt({ personaId: "R001", matchId: "R061", mode: "reconnect" });
    expect(p.giveBack).toBeNull();
    expect(p.system).toContain("Ask for nothing");
    expect(p.system).toContain("max 40 words");
    expect(p.user).toContain("How they know each other: architecture school, since 2013.");
    expect(p.user).toContain("Last contact: more than 3 years ago.");
    expect(p.user).not.toContain("Offer to lead with");
    expect(p.user).not.toContain("Sender's goal");
    expect(p.user).not.toContain("..");
  });

  it("refuses contacts that aren't dormant, and people who aren't contacts", () => {
    expect(() => reconnectPrompt({ personaId: "R076", matchId: "R082", mode: "reconnect" })).toThrow(/dormant/);
    expect(() => reconnectPrompt({ personaId: "R001", matchId: "R077", mode: "reconnect" })).toThrow(/dormant/);
    expect(() => reconnectPrompt({ personaId: null, matchId: "R061", mode: "reconnect" })).toThrow(/dormant/);
  });

  it("keeps asking for nothing when rewriting shorter", () => {
    const p = reconnectPrompt({ personaId: "R001", matchId: "R061", mode: "reconnect", shorter: true, previous: "Hola Rocío, ..." });
    expect(p.user).toContain("still asking for nothing");
  });

  it("keeps asking for nothing whatever change the sender asks for", () => {
    const p = reconnectPrompt({ personaId: "R001", matchId: "R061", mode: "reconnect", instruction: "Ask for an intro", previous: "Hola Rocío, ..." });
    expect(p.user).toContain("<change>\nAsk for an intro\n</change>");
    expect(p.system).toContain("the message still asks for nothing");
    expect(p.system).not.toContain("max 40 words");
  });
});

describe("intro through a dormant go-between", () => {
  // Any dormant tie A–B where B knows someone else T: an intro from A to T goes through B.
  const r = loadData().relations.find((x) => isDormant(x) && neighbours(x.persona_b).some((e) => e.to !== x.persona_a))!;
  const target = neighbours(r.persona_b).find((e) => e.to !== r.persona_a)!.to;

  it("asks to acknowledge the gap before asking", () => {
    const p = introPrompt({ personaId: r.persona_a, matchId: target, via: r.persona_b });
    expect(p.user).toContain("hasn't spoken to");
    expect(p.user).not.toContain("just reconnected");
  });

  it("after reconnecting, refers to it instead of apologising again", () => {
    const p = introPrompt({ personaId: r.persona_a, matchId: target, via: r.persona_b, afterReconnect: true });
    expect(p.user).toContain("has just reconnected");
    expect(p.user).not.toContain("hasn't spoken to");
  });
});
