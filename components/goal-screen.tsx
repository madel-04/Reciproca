"use client";

import { Menu } from "@base-ui/react/menu";
import { ArrowLeft, ArrowRight, Check, ChevronDown, Loader2, UserRound, X } from "lucide-react";
import Link from "next/link";
import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { addFiles, type Rejected } from "@/lib/attachments";
import { profileAnswers, type MyProfile } from "@/lib/accounts/fill";
import { EXAMPLES, type Example } from "@/lib/examples";
import { CONTACT_COLOR } from "@/lib/types";
import { cn } from "@/lib/utils";
import { AttachButton, AttachedFiles } from "./attach-files";
import { useT, useTr } from "./i18n";
import { Notice } from "./notice";
import { Planet } from "./planet";
import { useVoice, VoiceButton, VoiceError } from "./voice-input";

/**
 * The two questions, one at a time: what they want, then what they already have. A persona
 * fills in both, so it is offered on the first.
 */
export function GoalScreen(props: {
  question: "goal" | "have";
  goal: string;
  have: string;
  /** PDFs attached to the second question. */
  files: File[];
  persona: { id: string; label: string } | null;
  /** The logged-in person's profile; null when nobody is logged in. */
  myProfile: MyProfile | null;
  loading: boolean;
  error: string | null;
  onGoal: (v: string) => void;
  onHave: (v: string) => void;
  onFiles: (files: File[]) => void;
  onExample: (ex: Example) => void;
  onClearPersona: () => void;
  onNext: () => void;
  onBack: () => void;
  onSubmit: () => void;
  onDemo: () => void;
}) {
  const ref = useRef<HTMLTextAreaElement>(null);
  const voice = useVoice();
  const t = useT().goal;
  const attachButton = useRef<HTMLButtonElement>(null);
  const [rejected, setRejected] = useState<Rejected | null>(null);
  const [goalMissing, setGoalMissing] = useState(false);
  const first = props.question === "goal";
  const askForGoal = first && goalMissing && !props.goal.trim();
  const searching = !first && props.loading;

  return (
    <section className="mx-auto flex w-full max-w-[83rem] flex-1 flex-col justify-between gap-5 px-4 pt-6 pb-5 short:gap-3 short:pt-2.5 short:pb-3 lg:px-6">
      <div className="my-auto flex w-full flex-col gap-6 short:gap-4 lg:pl-2">
        <div className="space-y-3 short:space-y-2">
          <h1 id="question" className="type-hero max-w-[11em] lg:shorter:max-w-none">
            {first ? t.hero : t.haveLabel}
          </h1>
          <p className="type-body max-w-[35rem] text-pretty text-muted-foreground">{first ? t.intro : t.haveIntro}</p>
        </div>

        <form
          className="flex w-full max-w-[38rem] flex-col gap-5 short:gap-3.5"
          onSubmit={(e) => {
            e.preventDefault();
            if (searching) return;
            voice.cancel();
            if (!first) return props.onSubmit();
            // The button is never greyed out: without a goal it takes you to the field instead.
            if (!props.goal.trim()) {
              setGoalMissing(true);
              ref.current?.focus();
              return;
            }
            props.onNext();
          }}
        >
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 lg:mb-1 short:mb-0">
            {first && (
              <PersonaMenu
                current={props.persona}
                onPick={(ex) => {
                  voice.cancel();
                  props.onExample(ex);
                }}
              />
            )}
            {props.myProfile && (
              <FromProfile
                question={props.question}
                profile={props.myProfile}
                value={first ? props.goal : props.have}
                onFill={(text) => {
                  voice.cancel();
                  (first ? props.onGoal : props.onHave)(text);
                  // Their own words now, not a dataset person's.
                  if (props.persona) props.onClearPersona();
                  ref.current?.focus();
                }}
              />
            )}
          </div>
          <div>
            {first && (
              <label htmlFor="answer" className="type-lead mb-2 block w-fit short:mb-1.5">
                {t.goalLabel}
              </label>
            )}
            <div className="relative">
              <div className={cn("field", (voice.supported || !first) && "pr-12", voice.supported && !first && "pr-22")} data-on="sky" data-listening={!!voice.active || undefined}>
                <textarea
                  id="answer"
                  ref={ref}
                  aria-labelledby={first ? undefined : "question"}
                  aria-invalid={askForGoal || undefined}
                  aria-describedby={askForGoal ? "goal-missing" : undefined}
                  value={first ? props.goal : props.have}
                  onChange={(e) => {
                    voice.cancel();
                    (first ? props.onGoal : props.onHave)(e.target.value);
                  }}
                  // It wraps like a paragraph but stays one answer: Enter goes on.
                  onKeyDown={(e) => {
                    if (e.key !== "Enter" || e.shiftKey || e.nativeEvent.isComposing) return;
                    e.preventDefault();
                    e.currentTarget.form?.requestSubmit();
                  }}
                  placeholder={first ? t.goalPlaceholder : t.havePlaceholder}
                  className="max-h-[7lh] min-h-[3lh] short:max-h-[5lh] shorter:max-h-[4lh] shorter:min-h-[2lh]"
                  autoFocus
                />
              </div>
              {!first && (
                <AttachButton
                  button={attachButton}
                  onPick={(picked) => {
                    const added = addFiles(props.files, picked);
                    props.onFiles(added.files);
                    setRejected(added.rejected);
                  }}
                  className={cn("absolute bottom-2 short:bottom-[5px]", voice.supported ? "right-12" : "right-2")}
                />
              )}
              <VoiceButton
                voice={voice}
                label={first ? t.speakGoal : t.speakHave}
                field={props.question}
                value={first ? props.goal : props.have}
                onChange={first ? props.onGoal : props.onHave}
                textarea={ref}
                className="absolute right-2 bottom-2 short:bottom-[5px]"
              />
            </div>
            <VoiceError voice={voice} field={props.question} />
            {!first && (
              <AttachedFiles
                files={props.files}
                rejected={rejected}
                onRemove={(file) => {
                  props.onFiles(props.files.filter((f) => f !== file));
                  setRejected(null);
                  attachButton.current?.focus(); // the button they pressed is gone
                }}
              />
            )}
          </div>

          {props.error && (
            <Notice tone="error" title={t.errorTitle} action={{ label: t.tryDemo, onClick: props.onDemo }}>
              {props.error}
            </Notice>
          )}

          <div className="flex flex-wrap items-center gap-x-4 gap-y-2.5">
            <div className="flex gap-2.5 max-sm:w-full">
              {!first && (
                <Button type="button" variant="outline" size="xl" className="px-5 max-sm:px-4 short:h-11" onClick={props.onBack}>
                  {/* On a phone the arrow says it: both buttons have to fit on one line. */}
                  <ArrowLeft /> <span className="max-sm:sr-only">{t.back}</span>
                </Button>
              )}
              <Button type="submit" size="xl" className="max-sm:flex-1 max-sm:px-4 short:h-11" disabled={searching}>
                {searching && <Loader2 className="animate-spin" />}
                {first ? t.next : searching ? t.looking : t.submit}
                {!searching && <ArrowRight className="transition-transform group-hover/button:translate-x-0.5" />}
              </Button>
            </div>
            {askForGoal && (
              <p id="goal-missing" role="alert" className="type-caption animate-rise text-muted-foreground">
                {t.goalFirst}
              </p>
            )}
            {props.persona && !askForGoal && (
              <p className="type-caption flex animate-rise items-center gap-1 text-muted-foreground">
                {t.using(props.persona.label)}
                <button
                  type="button"
                  onClick={props.onClearPersona}
                  aria-label={t.stopUsing(props.persona.label)}
                  className="rounded-full p-1 transition-colors hover:bg-foreground/10 hover:text-foreground"
                >
                  <X className="size-3.5" />
                </button>
              </p>
            )}
          </div>
        </form>
      </div>
    </section>
  );
}

/**
 * "Use my profile": puts the profile's answer to this question in the box (after what's already
 * there). Without one, a link to the profile to write it.
 */
function FromProfile(props: { question: "goal" | "have"; profile: MyProfile; value: string; onFill: (text: string) => void }) {
  const m = useT();
  const t = m.goal;
  const answer = profileAnswers(props.profile, { skills: t.mySkills, canHelpWith: t.iCanOffer })[props.question];
  const pill =
    "type-caption flex h-9 items-center gap-1.5 rounded-full border border-border px-3.5 font-medium transition-colors outline-none hover:bg-foreground/10 focus-visible:ring-3 focus-visible:ring-ring/50";
  if (!answer) {
    return (
      <Link href="/profile" className={cn(pill, "text-muted-foreground hover:text-foreground")}>
        <UserRound className="size-3.5" aria-hidden /> {props.question === "goal" ? t.profileNoGoals : t.profileEmpty}
      </Link>
    );
  }
  const current = props.value.trim();
  const already = current.includes(answer);
  return (
    <button
      type="button"
      className={cn(pill, "disabled:opacity-60 disabled:hover:bg-transparent")}
      disabled={already}
      onClick={() => props.onFill(current ? `${current}\n${answer}` : answer)}
    >
      {already ? <Check className="size-3.5" strokeWidth={2.5} aria-hidden /> : <UserRound className="size-3.5" aria-hidden />}
      {already ? t.fromProfileDone : t.fromProfile}
    </button>
  );
}

/** "Start as a real person": fills the form with a persona's goal, what they have, and their survey and network. */
function PersonaMenu(props: { current: { id: string; label: string } | null; onPick: (ex: Example) => void }) {
  const current = EXAMPLES.find((ex) => ex.personaId === props.current?.id);
  const currentName = current?.label.split(" · ")[0];
  const t = useT().goal;
  const tr = useTr();
  return (
    <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
      <span id="persona-menu-label" className="type-caption text-muted-foreground">
        {t.startAs}
      </span>
      <Menu.Root>
        <Menu.Trigger
          aria-labelledby="persona-menu-label persona-menu-value"
          className="type-caption flex h-9 items-center gap-1 rounded-full border border-border px-3.5 font-medium transition-colors outline-none hover:bg-foreground/10 focus-visible:ring-3 focus-visible:ring-ring/50 data-popup-open:bg-foreground/14"
        >
          <span id="persona-menu-value">{currentName ?? t.pickPerson}</span>
          <ChevronDown className="size-3.5 opacity-70" aria-hidden />
        </Menu.Trigger>
        <Menu.Portal>
          <Menu.Positioner side="bottom" align="start" sideOffset={6} className="z-50">
            <Menu.Popup className="glass min-w-72 rounded-2xl! p-1.5 outline-none transition-[opacity,transform] duration-150 data-ending-style:scale-95 data-ending-style:opacity-0 data-starting-style:scale-95 data-starting-style:opacity-0">
              {/* Controlled by the chosen persona; picking the same one again resets the fields. */}
              <Menu.RadioGroup value={props.current?.id ?? ""}>
                {EXAMPLES.map((ex) => {
                  const [name, about] = ex.label.split(" · ");
                  return (
                    <Menu.RadioItem
                      key={ex.personaId}
                      value={ex.personaId}
                      label={name}
                      closeOnClick
                      onClick={() => props.onPick(ex)}
                      className="grid cursor-default grid-cols-[30px_1fr_1rem] items-center gap-x-3 rounded-xl px-3 py-2 outline-none select-none data-highlighted:bg-foreground/10"
                    >
                      <Planet id={ex.personaId} color={CONTACT_COLOR} size={30} />
                      <span className="min-w-0">
                        <span className="type-card block">{name}</span>
                        <span className="type-caption block text-muted-foreground first-letter:uppercase">{tr(about)}</span>
                      </span>
                      <Menu.RadioItemIndicator>
                        <Check className="size-4" strokeWidth={2.5} aria-hidden />
                      </Menu.RadioItemIndicator>
                    </Menu.RadioItem>
                  );
                })}
              </Menu.RadioGroup>
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.Root>
    </div>
  );
}
