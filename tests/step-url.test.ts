import { describe, expect, it } from "vitest";
import { hrefFor, isStep, stepFromSearch } from "@/lib/step-url";

describe("stepFromSearch", () => {
  it("defaults to goal", () => {
    expect(stepFromSearch("")).toEqual({ step: "goal", intro: false });
    expect(stepFromSearch("?fresh")).toEqual({ step: "goal", intro: false });
  });

  it("reads gaps and universe", () => {
    expect(stepFromSearch("?step=gaps")).toEqual({ step: "gaps", intro: false });
    expect(stepFromSearch("?step=universe")).toEqual({ step: "universe", intro: false });
  });

  it("only allows intro on universe", () => {
    expect(stepFromSearch("?step=universe&intro=1")).toEqual({ step: "universe", intro: true });
    expect(stepFromSearch("?step=gaps&intro=1")).toEqual({ step: "gaps", intro: false });
  });
});

describe("hrefFor", () => {
  it("omits step on goal and keeps other params", () => {
    expect(hrefFor({ step: "goal" }, "?fresh")).toBe("/?fresh=");
    expect(hrefFor({ step: "gaps" }, "?fresh")).toBe("/?fresh=&step=gaps");
  });

  it("adds intro only when asked", () => {
    expect(hrefFor({ step: "universe", intro: true })).toBe("/?step=universe&intro=1");
  });
});

describe("isStep", () => {
  it("accepts the three screens", () => {
    expect(isStep("goal")).toBe(true);
    expect(isStep("comp")).toBe(false);
  });
});
