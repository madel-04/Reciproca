"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "@/lib/api-client";
import { exampleFor, type Example } from "@/lib/examples";
import { gapsSteps, introSteps, universeSteps } from "@/lib/loading-copy";
import { applyGapEdits, type GapEdits } from "@/lib/gap-edits";
import type { DemoBundle, Gap, GapsResponse, Lens, Match, MatchesResponse } from "@/lib/types";
import { GapsScreen } from "./gaps-screen";
import { GoalScreen } from "./goal-screen";
import { Header, type Step } from "./header";
import { IntroPanel, type IntroState } from "./intro-panel";
import { SpaceBackdrop } from "./space-backdrop";
import { UniverseScreen } from "./universe-screen";

const ALL_LENSES: Lens[] = ["other", "been", "unusual", "comp"];
/** Complementary skills stays off until the user opts in (#77 planet count). */
const DEFAULT_LENSES: Lens[] = ["other", "been", "unusual"];
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

export function TalentUniverse({ novaLive = false }: { novaLive?: boolean }) {
  const [step, setStep] = useState<Step>("goal");

  // Step 1
  const [goal, setGoal] = useState("");
  const [have, setHave] = useState("");
  const [persona, setPersona] = useState<{ id: string; label: string } | null>(null);

  // Demo
  const [demo, setDemo] = useState<DemoBundle | null>(null);
  const [demoLoading, setDemoLoading] = useState(false);

  // Step 2
  const [gaps, setGaps] = useState<GapsResponse | null>(null);
  const [gapsLoading, setGapsLoading] = useState(false);
  const [gapsError, setGapsError] = useState<string | null>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [gapEdits, setGapEdits] = useState<GapEdits>({});

  // Step 3
  const [lensesOn, setLensesOn] = useState<Set<Lens>>(new Set(DEFAULT_LENSES));
  const [wildcardOn, setWildcardOn] = useState(true);
  const [results, setResults] = useState<Partial<Record<Lens, MatchesResponse>>>({});
  const [lensLoading, setLensLoading] = useState<Set<Lens>>(new Set());
  const [lensErrors, setLensErrors] = useState<Partial<Record<Lens, string>>>({});
  const [highlight, setHighlight] = useState<string | null>(null);
  const [intro, setIntro] = useState<IntroState | null>(null);
  const runId = useRef(0); // ignore responses from a previous goal

  // On a phone the button that leads on is far down the page; the next screen starts at its top.
  useEffect(() => {
    scrollTo({ top: 0, behavior: "instant" });
  }, [step]);

  // Fetch the graph's code while they read their gaps, so Universe opens without a hitch.
  useEffect(() => {
    if (step === "gaps") import("./universe-graph").catch(() => {});
  }, [step]);

  const resetDownstream = () => {
    runId.current++;
    setGaps(null);
    setSelected(new Set());
    setGapEdits({});
    setResults({});
    setLensErrors({});
    setLensLoading(new Set());
  };

  // ---- Step 1 → 2
  const submitGoal = async () => {
    resetDownstream();
    setDemo(null);
    setGapsError(null);
    setGapsLoading(true);
    setStep("gaps"); // each gap takes the place of a skeleton there as it arrives
    const id = runId.current;
    const arrived = new Set<string>();
    /** Every gap starts selected, but only once: they may have dropped one while the rest were on their way. */
    const select = (found: Gap[]) => {
      const added = found.map((g) => g.id).filter((gapId) => !arrived.has(gapId));
      added.forEach((gapId) => arrived.add(gapId));
      setSelected((s) => new Set([...s, ...added]));
    };
    try {
      const data = await api.gaps({ goal, have, personaId: persona?.id ?? null }, (gap) => {
        if (id !== runId.current) return;
        setGaps((g) => ({ gaps: [...(g?.gaps ?? []), gap], overlooked: "" }));
        select([gap]);
      });
      if (id !== runId.current) return;
      setGaps(data);
      select(data.gaps);
      setGapsLoading(false);
    } catch (e) {
      if (id !== runId.current) return;
      resetDownstream(); // half an answer is no answer
      setGapsError((e as Error).message);
      setGapsLoading(false);
      setStep("goal"); // it shows the error, and keeps what they wrote
    }
  };

  /** Load a precomputed demo bundle: the default persona when no id is given, or one picked in the header menu. */
  const startDemo = async (personaId?: string) => {
    setDemoLoading(true);
    try {
      const bundle = await api.demo(personaId);
      resetDownstream();
      setDemo(bundle);
      setGoal(bundle.goal);
      setHave(bundle.have);
      setPersona({ id: bundle.personaId, label: (exampleFor(bundle.personaId)?.label ?? bundle.personaId).split(" · ")[0] });
      setGapsError(null);
      setStep("gaps");
      setGapsLoading(true);
      await wait(600); // a beat of "thinking" so the demo reads naturally
      setGaps(bundle.gaps);
      setSelected(new Set(bundle.gaps.gaps.map((g) => g.id)));
      setGapsLoading(false); // not in finally: if the bundle fails to load, a search may still be streaming
    } catch (e) {
      setGapsError((e as Error).message);
    } finally {
      setDemoLoading(false);
    }
  };

  // ---- Step 2 → 3
  const loadLens = useCallback(
    async (lens: Lens, opts?: { force?: boolean }) => {
      if (!gaps) return;
      if (!opts?.force && results[lens]) return;
      const id = runId.current;
      setLensLoading((s) => new Set(s).add(lens));
      setLensErrors((e) => ({ ...e, [lens]: undefined }));
      try {
        let data: MatchesResponse;
        const chosen = applyGapEdits(gaps.gaps, gapEdits).filter((g) => selected.has(g.id) && g.title);
        // The demo's matches were computed for its own gaps: with a reworded or added one, search for real.
        const asFound = chosen.every((g) => gaps.gaps.includes(g));
        if (demo?.matches[lens] && asFound) {
          await wait(350 + Math.random() * 400);
          data = demo.matches[lens];
        } else {
          data = await api.matches({
            goal,
            gaps: chosen,
            lens,
            personaId: persona?.id ?? null,
          });
        }
        if (id === runId.current) setResults((r) => ({ ...r, [lens]: data }));
      } catch (e) {
        if (id === runId.current) setLensErrors((er) => ({ ...er, [lens]: (e as Error).message }));
      } finally {
        if (id === runId.current)
          setLensLoading((s) => {
            const n = new Set(s);
            n.delete(lens);
            return n;
          });
      }
    },
    [gaps, gapEdits, results, demo, goal, selected, persona],
  );

  /** Reword a gap or add one (a new own-gap id); null forgets the change, and with it an added gap. */
  const editGap = (id: string, title: string | null) => {
    setGapEdits((edits) => {
      const n = { ...edits };
      if (title === null) delete n[id];
      else n[id] = title;
      return n;
    });
  };

  const exploreUniverses = () => {
    runId.current++;
    setResults({});
    setLensErrors({});
    setLensLoading(new Set());
    setStep("universe");
    // run after state flush so loadLens sees the cleared results
    setTimeout(() => lensesOn.forEach((l) => loadLens(l, { force: true })), 0);
  };

  const toggleLens = (l: Lens) => {
    const next = new Set(lensesOn);
    if (next.has(l)) next.delete(l);
    else {
      next.add(l);
      loadLens(l);
    }
    setLensesOn(next);
  };

  // ---- Intro
  const openIntro = async (m: Match) => {
    setIntro({ match: m, message: "", loading: true, error: null });
    const via = m.warmPath?.hops.length === 3 ? m.warmPath.hops[1].id : null;
    try {
      let message: string;
      if (demo?.intros[m.id]) {
        await wait(500);
        message = demo.intros[m.id].message;
      } else {
        message = (await api.intro({ personaId: persona?.id ?? null, matchId: m.id, via })).message;
      }
      setIntro((s) => (s && s.match.id === m.id ? { ...s, message, loading: false } : s));
    } catch (e) {
      setIntro((s) => (s && s.match.id === m.id ? { ...s, loading: false, error: (e as Error).message } : s));
    }
  };

  const shorterIntro = async () => {
    if (!intro) return;
    const m = intro.match;
    const previous = intro.message;
    setIntro({ ...intro, loading: true, shortening: true });
    const via = m.warmPath?.hops.length === 3 ? m.warmPath.hops[1].id : null;
    try {
      let message: string;
      const cached = demo?.intros[m.id];
      if (cached && previous === cached.message) {
        await wait(400);
        message = cached.shorter;
      } else {
        message = (await api.intro({ personaId: persona?.id ?? null, matchId: m.id, via, shorter: true, previous })).message;
      }
      setIntro((s) => (s && s.match.id === m.id ? { ...s, message, loading: false, shortening: false } : s));
    } catch (e) {
      setIntro((s) => (s && s.match.id === m.id ? { ...s, loading: false, shortening: false, error: (e as Error).message } : s));
    }
  };

  // ---- What the loading states say (lib/loading-copy.ts): only steps that really run.
  const demoInfo = demo ? { name: persona?.label ?? null } : null;
  const gapsLoadingSteps = gapsSteps({ persona: !!persona, demo: demoInfo });
  // Same rule as loadLens: with a reworded or added gap, the demo searches for real, so say so.
  const demoGapsAsFound =
    !!gaps && applyGapEdits(gaps.gaps, gapEdits).filter((g) => selected.has(g.id) && g.title).every((g) => gaps.gaps.includes(g));
  const universeLoadingSteps = universeSteps({
    lenses: ALL_LENSES.filter((l) => lensesOn.has(l) && lensLoading.has(l)),
    persona: !!persona,
    novaLive,
    demo: demoGapsAsFound ? demoInfo : null,
  });
  const introVia = intro?.match.warmPath?.hops.length === 3 ? intro.match.warmPath.hops[1].name : null;
  const introLoadingSteps = intro
    ? introSteps({
        target: intro.match.name,
        via: introVia,
        giveBack: !!intro.match.giveBack,
        shorter: !!intro.shortening,
        reconnect: intro.mode === "reconnect",
        demo: !!demo?.intros[intro.match.id],
      })
    : [];

  const pickExample = (ex: Example) => {
    // A persona typed live in the demo starts from empty fields, clearing another persona's text.
    const fill = ex.prefill !== false;
    setGoal(fill ? ex.goal : "");
    setHave(fill ? ex.have : "");
    setPersona({ id: ex.personaId, label: ex.label.split(" · ")[0] });
    setDemo(null);
  };

  return (
    <div className="flex min-h-screen flex-col">
      <SpaceBackdrop step={step} />
      <Header
        step={step}
        reachable={{ goal: true, gaps: !!gaps || gapsLoading, universe: Object.keys(results).length > 0 || lensLoading.size > 0 }}
        onStep={setStep}
        onDemo={(id) => startDemo(id)}
        demoActive={!!demo}
        demoLoading={demoLoading}
        demoPersona={demo?.personaId ?? null}
      />
      {/* key: each step remounts, so every screen arrives with the same motion */}
      <main key={step} className="flex flex-1 animate-rise flex-col">
        {step === "goal" && (
          <GoalScreen
            goal={goal}
            have={have}
            persona={persona}
            loading={gapsLoading}
            error={gapsError}
            onGoal={setGoal}
            onHave={setHave}
            onExample={pickExample}
            onClearPersona={() => setPersona(null)}
            onSubmit={submitGoal}
            onDemo={() => startDemo()}
          />
        )}
        {step === "gaps" && (
          <GapsScreen
            goal={goal}
            data={gaps}
            loading={gapsLoading}
            loadingSteps={gapsLoadingSteps}
            edits={gapEdits}
            onEdit={editGap}
            selected={selected}
            onToggle={(id) =>
              setSelected((s) => {
                const n = new Set(s);
                if (n.has(id)) n.delete(id);
                else n.add(id);
                return n;
              })
            }
            onNext={exploreUniverses}
          />
        )}
        {step === "universe" && (
          <UniverseScreen
            lensesOn={lensesOn}
            results={results}
            loading={lensLoading}
            loadingSteps={universeLoadingSteps}
            errors={lensErrors}
            highlight={highlight}
            onToggleLens={toggleLens}
            onRetryLens={(l) => loadLens(l, { force: true })}
            wildcardOn={wildcardOn}
            onToggleWildcard={() => setWildcardOn((on) => !on)}
            onHighlight={setHighlight}
            onIntro={openIntro}
          />
        )}
      </main>
      <IntroPanel
        state={intro}
        loadingSteps={introLoadingSteps}
        onClose={() => setIntro(null)}
        onShorter={shorterIntro}
        onRetry={() => intro && openIntro(intro.match)}
        onEdit={(text) => setIntro((s) => (s ? { ...s, message: text } : s))}
      />
    </div>
  );
}
