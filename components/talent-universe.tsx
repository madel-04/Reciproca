"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { api, FilesError } from "@/lib/api-client";
import { doneTyping, handWritten, newDraft, replaceDraft, translateDraft, typeDraft, undoDraft, type Draft } from "@/lib/draft-history";
import { isOwnExample, type Filled } from "@/lib/example-text";
import { exampleFor, type Example } from "@/lib/examples";
import { gapsSteps, introSteps, universeSteps } from "@/lib/loading-copy";
import { applyGapEdits, type GapEdits } from "@/lib/gap-edits";
import { stepFromSearch, writeHistory, type StepHist } from "@/lib/step-url";
import type { DemoBundle, Gap, GapsResponse, Lens, Match, MatchesResponse } from "@/lib/types";
import { GapsScreen } from "./gaps-screen";
import type { MyProfile } from "@/lib/accounts/fill";
import { GoalScreen } from "./goal-screen";
import { Header, type Step } from "./header";
import { goBetween, IntroPanel, type DraftChange, type IntroState } from "./intro-panel";
import { localize, useDocumentLang, useT } from "./i18n";
import { useSiteLang } from "./site-language";
import type { SiteLang } from "@/lib/site-language";
import { SpaceBackdrop } from "./space-backdrop";
import { UniverseScreen } from "./universe-screen";

const ALL_LENSES: Lens[] = ["other", "been", "unusual", "comp"];
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

export function TalentUniverse({
  novaLive = false,
  accountName = null,
  myProfile = null,
}: {
  novaLive?: boolean;
  accountName?: string | null;
  /** The logged-in person's profile, to answer the first two questions with. */
  myProfile?: MyProfile | null;
}) {
  const [step, setStep] = useState<Step>("goal");

  // Steps 1 and 2: the two questions
  const [goal, setGoal] = useState("");
  const [have, setHave] = useState("");
  const [files, setFiles] = useState<File[]>([]); // PDFs: only here in memory, gone on reload
  const [persona, setPersona] = useState<{ id: string; label: string } | null>(null);
  const [filled, setFilled] = useState<Filled>({ goal: [], have: [] });
  /** The person the next search is for: nobody once the user has written their own text over the example. */
  const searchAs = persona && !isOwnExample(filled, { goal, have }) ? persona : null;

  // Demo
  const [demo, setDemo] = useState<DemoBundle | null>(null);
  const [demoLoading, setDemoLoading] = useState(false);

  // Step 3
  const [gaps, setGaps] = useState<GapsResponse | null>(null);
  const [gapsLoading, setGapsLoading] = useState(false);
  const [gapsError, setGapsError] = useState<string | null>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [gapEdits, setGapEdits] = useState<GapEdits>({});

  // Step 4
  const [lensesOn, setLensesOn] = useState<Set<Lens>>(new Set(ALL_LENSES));
  const [wildcardOn, setWildcardOn] = useState(true);
  const [results, setResults] = useState<Partial<Record<Lens, MatchesResponse>>>({});
  const [lensLoading, setLensLoading] = useState<Set<Lens>>(new Set());
  const [lensErrors, setLensErrors] = useState<Partial<Record<Lens, string>>>({});
  const [highlight, setHighlight] = useState<string | null>(null);
  const [intro, setIntro] = useState<IntroState | null>(null); // kept when the pop-up closes, so a stray click loses nothing
  const [introOpen, setIntroOpen] = useState(false);
  /** The page's language (header menu): everything on screen is in it, and so is each new draft. */
  const lang = useSiteLang();
  const t = useT();
  useDocumentLang();
  const draftLang = useRef(lang);
  const introId = useRef(0); // ignore answers for a draft that is no longer there
  const runId = useRef(0); // ignore responses from a previous goal

  /** Move between the steps and record it in the browser history (Back stays in-app). */
  const goStep = useCallback((next: Step, opts?: { replace?: boolean; intro?: boolean }) => {
    const hist: StepHist = { step: next, intro: !!opts?.intro };
    setStep(next);
    if (!hist.intro) setIntroOpen(false);
    writeHistory(hist, opts?.replace ? "replace" : "push");
  }, []);

  // Seed history, then keep React step in sync when the user hits Back/Forward.
  useEffect(() => {
    // Always from Goal: what the other steps show doesn't survive a reload.
    writeHistory({ step: "goal" }, "replace");
    const onPop = (e: PopStateEvent) => {
      const hist = (e.state as StepHist | null) ?? stepFromSearch(window.location.search);
      setStep(hist.step);
      setIntroOpen(!!hist.intro);
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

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
    introId.current++;
    setIntro(null);
    setIntroOpen(false);
  };

  // ---- Step 2 → 3
  const submitGoal = async () => {
    resetDownstream();
    setPersona(searchAs);
    setGapsError(null);
    setGapsLoading(true);
    goStep("gaps"); // each gap takes the place of a skeleton there as it arrives
    const id = runId.current;
    // A demo persona's answers, as filled in: its precomputed gaps, after a beat of "thinking".
    if (demo) {
      await wait(600);
      if (id !== runId.current) return;
      setGaps(demo.gaps);
      setSelected(new Set(demo.gaps.gaps.map((g) => g.id)));
      setGapsLoading(false);
      return;
    }
    const arrived = new Set<string>();
    /** Every gap starts selected, but only once: they may have dropped one while the rest were on their way. */
    const select = (found: Gap[]) => {
      const added = found.map((g) => g.id).filter((gapId) => !arrived.has(gapId));
      added.forEach((gapId) => arrived.add(gapId));
      setSelected((s) => new Set([...s, ...added]));
    };
    try {
      const data = await api.gaps({ goal, have, personaId: searchAs?.id ?? null, files }, (gap) => {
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
      setGapsError(e instanceof FilesError ? t.goal.files.errors[e.code] : (e as Error).message);
      setGapsLoading(false);
      goStep("have", { replace: true }); // it shows the error, and keeps what they wrote
    }
  };

  /**
   * Load a precomputed demo bundle: the default persona when no id is given, or one picked in the header menu.
   * It fills in the persona's answers on the first question and waits for Continue, so every step shows;
   * `skipQuestions` goes straight to the gaps (from an error, once they've already answered).
   */
  const startDemo = async (personaId?: string, opts?: { skipQuestions?: boolean }) => {
    setDemoLoading(true);
    try {
      const bundle = await api.demo(personaId);
      resetDownstream();
      setDemo(bundle);
      fillIn(bundle.goal, bundle.have);
      setFiles([]);
      setPersona({ id: bundle.personaId, label: (exampleFor(bundle.personaId)?.label ?? bundle.personaId).split(" · ")[0] });
      setGapsError(null);
      setGapsLoading(false); // a search still on its way is dropped by resetDownstream
      if (!opts?.skipQuestions) {
        goStep("goal", { replace: step === "goal" });
        return;
      }
      goStep("gaps");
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

  // ---- Step 3 → 4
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
            have,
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
    [gaps, gapEdits, results, demo, goal, have, selected, persona],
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
    goStep("universe");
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
  /** Who /api/intro writes to: in a reconnect, the contact on the way to the match. */
  const introTarget = ({ match: m, mode }: Pick<IntroState, "match" | "mode">) => {
    const via = goBetween(m)?.id ?? null;
    return { personaId: persona?.id ?? null, lang, ...(mode === "reconnect" && via ? { matchId: via, mode } : { matchId: m.id, via }) };
  };
  /** The demo's saved versions of this message, in the persona's own language. */
  const savedIntro = intro?.mode === "intro" ? demo?.intros[intro.match.id] : undefined;
  /** A saved demo message in another language: translated (data/i18n has it ready), not written anew. */
  const savedIn = async (text: string, to: SiteLang) => (demo && demo.introLang !== to ? (await localize([text], to))[0] : text);

  const writeIntro = async (match: Match, mode: IntroState["mode"]) => {
    const id = ++introId.current;
    const blank: IntroState = { match, mode, draft: null, error: null, rewriting: null, failed: null };
    setIntro(blank);
    try {
      const saved = mode === "intro" ? demo?.intros[match.id] : undefined;
      let message: string;
      if (saved) [message] = await Promise.all([savedIn(saved.message, lang), wait(500)]);
      else message = (await api.intro(introTarget(blank))).message;
      if (id === introId.current) setIntro({ ...blank, draft: newDraft(message, lang) });
    } catch (e) {
      if (id === introId.current) setIntro({ ...blank, error: (e as Error).message });
    }
  };

  // A new page language rewrites the draft on screen in it, unless they have already changed that draft.
  useEffect(() => {
    if (draftLang.current === lang) return;
    draftLang.current = lang;
    if (!intro || intro.rewriting || (intro.draft && intro.draft.past.length > 0)) return;
    writeIntro(intro.match, intro.mode);
    // Only the language starts this; the draft it reads is the one on screen at that moment.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lang]);

  /** Opening the same person again finds the draft as they left it. Back closes the pop-up first. */
  const openIntro = (match: Match, mode: IntroState["mode"] = "intro") => {
    if (!introOpen) writeHistory({ step: "universe", intro: true });
    setIntroOpen(true);
    if (intro?.match === match && intro.mode === mode && !intro.error) return;
    writeIntro(match, mode);
  };

  /** Prefer history.back() when this open pushed an intro entry, so Forward can reopen. */
  const closeIntro = () => {
    const hist = window.history.state as StepHist | null;
    if (hist?.intro) window.history.back();
    else {
      setIntroOpen(false);
      writeHistory({ step }, "replace");
    }
  };

  const editDraft = (edit: (d: Draft) => Draft) => setIntro((s) => (s?.draft ? { ...s, draft: edit(s.draft) } : s));

  /** Once they move on, a change that failed is old news. */
  const forgetFailure = () => setIntro((s) => (s?.failed ? { ...s, failed: null } : s));

  /** What the demo has saved for this change, if the draft on screen is still one of its messages. */
  const savedChange = async (change: DraftChange, { text, lang: from }: Draft): Promise<string | null> => {
    if (!savedIntro || "instruction" in change) return null;
    const { message, shorter } = savedIntro;
    const [messageNow, shorterNow] = await Promise.all([savedIn(message, from), savedIn(shorter, from)]);
    if ("shorter" in change) return text === messageNow ? shorterNow : null;
    const source = text === messageNow ? message : text === shorterNow ? shorter : null;
    const translated = source && (await savedIn(source, change.lang));
    // The same text back in another language: there was no translation to be had.
    return translated === source && change.lang !== demo?.introLang ? null : translated;
  };

  /** Claude rewrites the draft on screen. It stays there meanwhile, and if the change fails. */
  const changeIntro = async (change: DraftChange): Promise<boolean> => {
    if (!intro?.draft || intro.rewriting) return false;
    const id = introId.current;
    const { text: previous, lang: draftIn } = intro.draft;
    const saved = await savedChange(change, intro.draft);
    const fail = (message: string) => {
      if (id === introId.current) setIntro((s) => s && { ...s, rewriting: null, failed: { change, message } });
      return false;
    };
    setIntro((s) => s && { ...s, rewriting: { change, saved: !!saved }, failed: null });
    try {
      if (saved) await wait(400);
      // What they've put into this draft goes with every change, so none of them loses it.
      const kept = { asked: intro.draft.asked, handWritten: handWritten(intro.draft) };
      const request = "instruction" in change ? { instruction: change.instruction } : { shorter: true };
      const message =
        saved ??
        ("lang" in change
          ? await api.translateDraft(previous, change.lang)
          : (await api.intro({ ...introTarget(intro), lang: draftIn, ...request, previous, ...kept })).message);
      if (id !== introId.current) return false;
      if (!message.trim()) return fail(t.intro.empty);
      if ("lang" in change) {
        setIntro((s) => s && { ...s, rewriting: null, draft: s.draft && translateDraft(s.draft, message, change.lang) });
        return true;
      }
      // Claude leaves out what it would have to make up, and sometimes that is the whole change.
      if (message.trim() === previous.trim())
        return fail(intro.mode === "reconnect" ? t.intro.unchangedReconnect : t.intro.unchangedIntro);
      const asked = "own" in change ? change.instruction : undefined;
      setIntro((s) => s && { ...s, rewriting: null, draft: s.draft && replaceDraft(s.draft, message, asked) });
      return true;
    } catch (e) {
      const demoNote = savedIntro ? t.intro.demoNote : "";
      return fail((e as Error).message + demoNote);
    }
  };

  // ---- What the loading states say (lib/loading-copy.ts): only steps that really run.
  const demoInfo = demo ? { name: persona?.label ?? null } : null;
  const gapsLoadingSteps = gapsSteps({ persona: !!persona, files: files.length > 0, demo: demoInfo }, t.loading);
  // Same rule as loadLens: with a reworded or added gap, the demo searches for real, so say so.
  const demoGapsAsFound =
    !!gaps && applyGapEdits(gaps.gaps, gapEdits).filter((g) => selected.has(g.id) && g.title).every((g) => gaps.gaps.includes(g));
  const universeLoadingSteps = universeSteps({
    lenses: ALL_LENSES.filter((l) => lensesOn.has(l) && lensLoading.has(l)),
    persona: !!persona,
    novaLive,
    demo: demoGapsAsFound ? demoInfo : null,
  }, t.loading);
  const introVia = intro ? goBetween(intro.match)?.name : null;
  const introLoadingSteps = intro
    ? introSteps({
        target: (intro.mode === "reconnect" && introVia) || intro.match.name,
        via: introVia,
        giveBack: !!intro.match.giveBack,
        shorter: !!intro.rewriting && "shorter" in intro.rewriting.change,
        rewrite: !!intro.rewriting,
        translate: !!intro.rewriting && "lang" in intro.rewriting.change,
        reconnect: intro.mode === "reconnect",
        demo: intro.rewriting ? intro.rewriting.saved : !!savedIntro,
      }, t.loading)
    : [];

  /** Our example text in the fields, in the page's language once it arrives, unless they've started changing it. */
  const fillIn = (goalText: string, haveText: string) => {
    setGoal(goalText);
    setHave(haveText);
    setFilled({ goal: goalText ? [goalText] : [], have: haveText ? [haveText] : [] });
    if (lang === "en") return;
    localize([goalText, haveText], lang).then(([g, h]) => {
      setFilled((now) => (now.goal[0] === goalText && now.have[0] === haveText ? { goal: [goalText, g], have: [haveText, h] } : now));
      setGoal((now) => (now === goalText ? g : now));
      setHave((now) => (now === haveText ? h : now));
    });
  };

  const pickExample = (ex: Example) => {
    // A persona typed live in the demo starts from empty fields, clearing another persona's text.
    const fill = ex.prefill !== false;
    fillIn(fill ? ex.goal : "", fill ? ex.have : "");
    setFiles([]); // they belong to whoever was there before
    setPersona({ id: ex.personaId, label: ex.label.split(" · ")[0] });
    setDemo(null);
  };

  return (
    <div className="flex min-h-screen flex-col">
      {/* Here and not in the layout's metadata, which can't know the page's language. React puts them in <head>. */}
      <title>{t.page.title}</title>
      <meta name="description" content={t.goal.intro} />
      <SpaceBackdrop step={step} />
      <Header
        step={step}
        reachable={{ goal: true, have: !!goal.trim(), gaps: !!gaps || gapsLoading, universe: Object.keys(results).length > 0 || lensLoading.size > 0 }}
        onStep={(s) => goStep(s)}
        onDemo={(id) => startDemo(id)}
        demoActive={!!demo}
        demoLoading={demoLoading}
        demoPersona={demo?.personaId ?? null}
        accountName={accountName}
      />
      {/* key: each step remounts, so every screen arrives with the same motion */}
      <main key={step} className="flex flex-1 animate-rise flex-col">
        {(step === "goal" || step === "have") && (
          <GoalScreen
            question={step}
            goal={goal}
            have={have}
            files={files}
            persona={searchAs}
            myProfile={myProfile}
            loading={gapsLoading}
            error={gapsError}
            // The demo's gaps were found for its own answers: once they change them, search for real.
            onGoal={(v) => {
              setGoal(v);
              setDemo(null);
            }}
            onHave={(v) => {
              setHave(v);
              setDemo(null);
            }}
            onFiles={(f) => {
              setFiles(f);
              setDemo(null);
            }}
            onExample={pickExample}
            // Without the person, the demo's gaps, which quote their survey, go too.
            onClearPersona={() => {
              setPersona(null);
              setDemo(null);
            }}
            onNext={() => {
              setGapsError(null);
              // With a goal of their own, the example's background isn't theirs either.
              if (persona && !searchAs && filled.have.includes(have)) setHave("");
              goStep("have");
            }}
            onBack={() => goStep("goal")}
            // The browser's Forward button can bring them here after deleting their goal.
            onSubmit={() => (goal.trim() ? submitGoal() : goStep("goal"))}
            onDemo={() => startDemo(undefined, { skipQuestions: true })}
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
            written={`${goal}\n${have}`}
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
            onIntro={(m) => openIntro(m)}
          />
        )}
      </main>
      <IntroPanel
        state={intro}
        open={introOpen}
        loadingSteps={introLoadingSteps}
        onClose={closeIntro}
        onRetry={() => intro && writeIntro(intro.match, intro.mode)}
        onType={(text) => {
          editDraft((d) => typeDraft(d, text));
          forgetFailure();
        }}
        onDoneTyping={() => editDraft(doneTyping)}
        onUndo={() => {
          editDraft(undoDraft);
          forgetFailure();
        }}
        onChange={changeIntro}
      />
    </div>
  );
}
