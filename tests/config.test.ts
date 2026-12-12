import { describe, expect, it } from "vitest";
import { loadAreas, loadCapabilities, loadEngineConfig, parseAreas, parseCapabilities } from "@/lib/config";

describe("config", () => {
  it("areas.yaml has the 15 data areas and valid adjacency", () => {
    const areas = loadAreas();
    expect(areas.areas).toHaveLength(15);
    expect(areas.areas).toContain("Salud");
    expect(areas.adjacent.length).toBeGreaterThan(0);
  });

  it("capabilities.yaml has ~25 capabilities including the required ones", () => {
    const ids = loadCapabilities().map((c) => c.id);
    expect(ids.length).toBeGreaterThanOrEqual(23);
    for (const required of [
      "user_retention", "behaviour_change", "engagement_optimization", "funnel_analysis",
      "experimentation", "conversion_optimization", "churn_prediction", "customer_success",
      "community_building", "pricing", "b2b_sales", "partnerships", "regulatory_compliance",
      "product_design_ux", "data_analysis", "software_engineering", "operations_logistics",
      "people_management", "hiring", "content_communication", "fundraising",
      "internationalization", "career_change",
    ]) expect(ids).toContain(required);
  });

  it("engine weights sum to 1", () => {
    const w = loadEngineConfig().scoring.weights;
    expect(w.capability_overlap + w.evidence_strength + w.seniority_fit + w.distance_bonus).toBeCloseTo(1);
  });

  it("rejects an adjacency pair with an unknown area", () => {
    const areas = loadAreas();
    expect(() => parseAreas({ ...areas, adjacent: [["Salud", "Gaming"]] })).toThrow(/unknown area/);
  });

  it("rejects a capability mapped to an area outside the 15", () => {
    const bad = { capabilities: [{ id: "x", name: "X", definition: "d", industries: [{ area: "Telecom", prior_weight: 0.5 }] }] };
    expect(() => parseCapabilities(bad, loadAreas())).toThrow(/unknown area "Telecom"/);
  });

  it("rejects prior_weight outside 0-1 and duplicate ids", () => {
    const areas = loadAreas();
    const cap = { id: "x", name: "X", definition: "d", industries: [{ area: "Salud", prior_weight: 1.5 }] };
    expect(() => parseCapabilities({ capabilities: [cap] }, areas)).toThrow();
    const ok = { ...cap, industries: [{ area: "Salud", prior_weight: 0.5 }] };
    expect(() => parseCapabilities({ capabilities: [ok, ok] }, areas)).toThrow(/duplicate id/);
  });
});
