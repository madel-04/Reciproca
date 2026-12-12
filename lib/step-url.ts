// Browser history for the flow screens: ?step=have|gaps|universe (goal is bare "/").
// pushState on forward moves; popstate restores the previous screen so Back stays in the app.
import type { Step } from "@/components/header";

export type StepHist = { step: Step; intro?: boolean };

const STEPS: Step[] = ["goal", "have", "gaps", "universe"];

export function isStep(v: unknown): v is Step {
  return typeof v === "string" && (STEPS as string[]).includes(v);
}

/** Read the flow position from a query string (`?step=universe&intro=1`). */
export function stepFromSearch(search: string): StepHist {
  const q = new URLSearchParams(search.startsWith("?") ? search.slice(1) : search);
  const raw = q.get("step");
  const step: Step = isStep(raw) ? raw : "goal";
  const intro = step === "universe" && (q.get("intro") === "1" || q.get("intro") === "true");
  return { step, intro };
}

/** Path + query for a history entry; keeps unrelated params (e.g. `fresh`). */
export function hrefFor(hist: StepHist, currentSearch = ""): string {
  const q = new URLSearchParams(currentSearch.startsWith("?") ? currentSearch.slice(1) : currentSearch);
  if (hist.step === "goal") q.delete("step");
  else q.set("step", hist.step);
  if (hist.intro) q.set("intro", "1");
  else q.delete("intro");
  const s = q.toString();
  return s ? `/?${s}` : "/";
}

export function writeHistory(hist: StepHist, mode: "push" | "replace" = "push") {
  if (typeof window === "undefined") return;
  const url = hrefFor(hist, window.location.search);
  // Next keeps its own notes in the entry, and reloads the page when Back lands on one without
  // them. It adds them to new entries itself, but not yet when the first screen mounts.
  if (mode === "replace") window.history.replaceState({ ...window.history.state, intro: false, ...hist }, "", url);
  else window.history.pushState(hist, "", url);
}
