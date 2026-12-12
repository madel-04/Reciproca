import { describe, expect, it } from "vitest";
import { findWildcards, WILDCARD_LIMIT } from "@/lib/nova";
import type { Gap } from "@/lib/types";
import { wildcardsOf } from "@/lib/wildcards";

const gap = (title: string) => ({ title }) as Gap;
const ids = async (goal: string, gaps: Gap[] = []) => (await findWildcards({ goal, gaps })).map((m) => m.id);

describe("findWildcards", () => {
  it("returns every related profile, most related first", async () => {
    // The demo goal: hotels + architects (NOVA-001) and a local network (NOVA-002).
    const goal =
      "Build a local network in Sevilla so my career doesn't depend on one US employer. I want to meet architects and project managers working for hotel chains and tourism developers.";
    expect(await ids(goal)).toEqual(["NOVA-001", "NOVA-002"]);
  });

  it("reads gap titles too, and ignores accents", async () => {
    expect(await ids("Cambiar de trabajo", [gap("Formación en enfermería")])).toEqual(["NOVA-003"]);
  });

  it("returns all three when all are related, never more than the limit", async () => {
    const all = await ids("Hotel nurse who wants to train others and build a local community");
    expect(all).toHaveLength(3);
    expect(all.length).toBeLessThanOrEqual(WILDCARD_LIMIT);
  });

  it("falls back to one default wildcard when nothing is related", async () => {
    expect(await ids("Raise a seed round for a fintech")).toEqual(["NOVA-002"]);
  });

  it("marks wildcards as outside the dataset: no score, no give-back", async () => {
    for (const m of await findWildcards({ goal: "hotel teacher", gaps: [] })) {
      expect(m).toMatchObject({ lens: "wildcard", source: "nova", score: null, giveBack: null, warmPath: null });
    }
  });
});

describe("wildcardsOf", () => {
  it("reads older results that only have a single wildcard", () => {
    const w = { id: "NOVA-001" };
    expect(wildcardsOf({ wildcard: w } as never)).toEqual([w]);
    expect(wildcardsOf({ wildcard: null } as never)).toEqual([]);
    expect(wildcardsOf(undefined)).toEqual([]);
  });
});
