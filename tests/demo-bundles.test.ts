import fs from "node:fs";
import { describe, expect, it } from "vitest";
import { GET } from "@/app/api/demo/route";
import { demoPath } from "@/lib/data";
import { DEMO_PERSONA, DEMO_PERSONAS, exampleFor } from "@/lib/examples";
import type { DemoBundle, Lens } from "@/lib/types";
import { wildcardsOf } from "@/lib/wildcards";

const LENSES: Lens[] = ["other", "been", "unusual"];
const get = (query = "") => GET(new Request(`http://localhost/api/demo${query}`));

describe("demoPath", () => {
  it("maps a persona id to data/demo/<id>.json", () => {
    expect(demoPath("R076")?.replace(/\\/g, "/")).toMatch(/data\/demo\/R076\.json$/);
  });

  it("rejects anything that is not a persona id", () => {
    for (const bad of ["", "R1", "r001", "R0001", "../demo", "R001/../../x", "R001.json"]) expect(demoPath(bad)).toBeNull();
  });
});

describe("demo bundles", () => {
  it("lists the default persona first", () => {
    expect(DEMO_PERSONAS[0]).toBe(DEMO_PERSONA);
  });

  for (const id of DEMO_PERSONAS) {
    describe(id, () => {
      const file = demoPath(id)!;
      const bundle = (): DemoBundle => JSON.parse(fs.readFileSync(file, "utf8"));

      it("has a bundle that matches its goal-screen example", () => {
        expect(fs.existsSync(file)).toBe(true);
        const example = exampleFor(id)!;
        expect(example).toBeDefined();
        expect(bundle()).toMatchObject({ personaId: id, goal: example.goal, have: example.have });
      });

      it("has gaps and all three lenses", () => {
        const b = bundle();
        expect(b.gaps.gaps.length).toBeGreaterThan(0);
        for (const lens of LENSES) expect(b.matches[lens]?.matches).toBeDefined();
      });

      it("keeps the mock wildcards, each with an intro", () => {
        const b = bundle();
        const wildcards = wildcardsOf(b.matches.other);
        expect(wildcards.length).toBeGreaterThan(0);
        for (const w of wildcards) {
          expect(w.id).toMatch(/^NOVA-\d{3}$/); // never live Nova people in a committed bundle
          expect(b.intros[w.id]?.message).toBeTruthy();
        }
      });
    });
  }
});

describe("GET /api/demo", () => {
  it("serves the default persona", async () => {
    const res = await get();
    expect(res.status).toBe(200);
    expect((await res.json()).personaId).toBe(DEMO_PERSONA);
  });

  it("serves another persona by id", async () => {
    const res = await get(`?persona=${DEMO_PERSONAS[1]}`);
    expect(res.status).toBe(200);
    expect((await res.json()).personaId).toBe(DEMO_PERSONAS[1]);
  });

  it("refuses ids that are not persona ids", async () => {
    expect((await get("?persona=..%2Fprofiles")).status).toBe(400);
  });

  it("says when a persona has no bundle", async () => {
    const res = await get("?persona=R999");
    expect(res.status).toBe(404);
    expect((await res.json()).error).toBe("No demo bundle for R999");
  });
});
