import { describe, expect, it } from "vitest";
import { demoStep, gapsSteps, introSteps, universeSteps } from "@/lib/loading-copy";

describe("gapsSteps", () => {
  it("reads the goal, then compares it with what they have", () => {
    expect(gapsSteps({ persona: false })).toEqual([
      "Reading your goal and what you already have…",
      "Comparing your goal with what you already have…",
    ]);
  });

  it("mentions the survey and network only for a persona, whose data is really in the prompt", () => {
    expect(gapsSteps({ persona: true })).toContain("Checking your survey answers and your network…");
  });

  it("mentions the files only when some are attached", () => {
    expect(gapsSteps({ persona: false, files: true })).toContain("Reading the files you attached…");
  });

  it("says nothing runs in Demo mode", () => {
    expect(gapsSteps({ persona: true, demo: { name: "Marisol T." } })).toEqual(["Loading saved results for Marisol T.…"]);
    expect(demoStep()).toBe("Loading saved results…");
  });
});

describe("universeSteps", () => {
  it("follows the real order: score everyone, warm paths, one ranking per lens, then Nova", () => {
    expect(universeSteps({ lenses: ["other", "been", "unusual"], persona: true, novaLive: true })).toEqual([
      "Scoring 200 career histories against your gaps…",
      "Checking who you can reach through your contacts…",
      "Finding who solved this in other industries…",
      "Finding who's been where you are…",
      "Finding who took an unusual route…",
      "Asking Nova for people outside the network…",
    ]);
  });

  it("only names the lenses that are loading, and never Nova when it isn't set up", () => {
    const steps = universeSteps({ lenses: ["been"], persona: false, novaLive: false });
    expect(steps).toEqual(["Scoring 200 career histories against your gaps…", "Finding who's been where you are…"]);
    expect(steps.join(" ")).not.toMatch(/Nova|contacts/);
  });

  it("says nothing runs in Demo mode", () => {
    expect(universeSteps({ lenses: ["other"], persona: true, novaLive: true, demo: { name: "Sergio T." } })).toEqual([
      "Loading saved results for Sergio T.…",
    ]);
  });
});

describe("introSteps", () => {
  it("names who the message goes to, and the go-between when there is one", () => {
    expect(introSteps({ target: "Irene C." })).toEqual(["Writing your message to Irene C.…"]);
    expect(introSteps({ target: "Irene C.", via: "Adrián L." })).toEqual(["Writing to Adrián L. about Irene C.…"]);
  });

  it("adds the give-back line only when there is something to offer", () => {
    expect(introSteps({ target: "Irene C.", giveBack: true })).toEqual([
      "Writing your message to Irene C.…",
      "Adding what you can offer, if it fits…",
    ]);
  });

  it("covers shorter rewrites, reconnect messages and saved demo drafts", () => {
    expect(introSteps({ target: "X", shorter: true, rewrite: true, giveBack: true })).toEqual(["Making it shorter…"]);
    expect(introSteps({ target: "X", rewrite: true, giveBack: true })).toEqual(["Rewriting it with your change…"]);
    expect(introSteps({ target: "Rocío A.", reconnect: true })).toEqual(["Writing a hello to Rocío A., no favours asked…"]);
    expect(introSteps({ target: "X", demo: true })).toEqual(["Loading the saved message…"]);
    expect(introSteps({ target: "X", demo: true, shorter: true })).toEqual(["Loading the saved shorter version…"]);
  });
});
