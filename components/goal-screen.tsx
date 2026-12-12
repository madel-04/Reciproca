"use client";

import { Menu } from "@base-ui/react/menu";
import { ArrowRight, Check, ChevronDown, Loader2, X } from "lucide-react";
import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { EXAMPLES, type Example } from "@/lib/examples";
import { CONTACT_COLOR } from "@/lib/types";
import { cn } from "@/lib/utils";
import { useT, useTr } from "./i18n";
import { Notice } from "./notice";
import { Planet } from "./planet";
import { useVoice, VoiceButton, VoiceError, VoiceLanguageMenu } from "./voice-input";

export function GoalScreen(props: {
  goal: string;
  have: string;
  persona: { id: string; label: string } | null;
  loading: boolean;
  error: string | null;
  onGoal: (v: string) => void;
  onHave: (v: string) => void;
  onExample: (ex: Example) => void;
  onClearPersona: () => void;
  onSubmit: () => void;
  onDemo: () => void;
}) {
  const goalRef = useRef<HTMLTextAreaElement>(null);
  const haveRef = useRef<HTMLTextAreaElement>(null);
  const voice = useVoice();
  const t = useT().goal;
  const [goalMissing, setGoalMissing] = useState(false);
  const askForGoal = goalMissing && !props.goal.trim();

  return (
    <section className="mx-auto flex w-full max-w-[83rem] flex-1 flex-col justify-between gap-5 px-4 pt-6 pb-5 short:gap-3 short:pt-2.5 short:pb-3 lg:px-6">
      <div className="my-auto flex w-full flex-col gap-6 short:gap-4 lg:pl-2">
        <div className="space-y-3 short:space-y-2">
          <h1 className={cn("type-hero max-w-[11em] lg:shorter:max-w-none", props.error && "lg:shorter:sr-only")}>{t.hero}</h1>
          {/* An error takes this space instead (and the title's, on a very short window), so the examples below stay in view. */}
          {!props.error && (
            <p className="type-body max-w-[35rem] lg:shorter:hidden text-pretty text-muted-foreground">
              {t.intro}
            </p>
          )}
        </div>

        <form
          className="flex w-full max-w-[38rem] flex-col gap-5 short:gap-3.5"
          onSubmit={(e) => {
            e.preventDefault();
            if (props.loading) return;
            voice.cancel();
            // The button is never greyed out: without a goal it takes you to the field instead.
            if (!props.goal.trim()) {
              setGoalMissing(true);
              goalRef.current?.focus();
              return;
            }
            props.onSubmit();
          }}
        >
          <PersonaMenu
            current={props.persona}
            onPick={(ex) => {
              voice.cancel();
              props.onExample(ex);
            }}
          />
          <div className="relative">
            {/* The button is a sibling of the label, so it isn't read out as part of the field's name. */}
            <div className="relative">
              <label className="block">
                <span className="type-lead mb-2 block short:mb-1.5">{t.goalLabel}</span>
                <span className={cn("field", voice.supported && "pr-24")} data-on="sky" data-listening={voice.active?.field === "goal" || undefined}>
                  <textarea
                    ref={goalRef}
                    aria-invalid={askForGoal || undefined}
                    aria-describedby={askForGoal ? "goal-missing" : undefined}
                    value={props.goal}
                    onChange={(e) => {
                      voice.cancel();
                      props.onGoal(e.target.value);
                    }}
                    placeholder={t.goalPlaceholder}
                    className={cn("min-h-[2lh]", props.error ? "max-h-[3lh] short:max-h-[2lh]" : "max-h-[4lh] short:max-h-[3lh]")}
                    autoFocus
                  />
                </span>
              </label>
              <VoiceButton
                voice={voice}
                label={t.speakGoal}
                field="goal"
                value={props.goal}
                onChange={props.onGoal}
                textarea={goalRef}
                className="absolute right-2 bottom-2 short:bottom-[5px]"
              />
              {/* One language for both fields: the same control sits beside each microphone. */}
              <VoiceLanguageMenu voice={voice} className="absolute right-11 bottom-2 short:bottom-[5px]" />
            </div>
            <VoiceError voice={voice} field="goal" />
          </div>
          <div>
            <div className="relative">
              <label className="block">
                <span className="type-lead mb-2 block short:mb-1.5">{t.haveLabel}</span>
                <span className={cn("field", voice.supported && "pr-24")} data-on="sky" data-listening={voice.active?.field === "have" || undefined}>
                  <textarea
                    ref={haveRef}
                    value={props.have}
                    onChange={(e) => {
                      voice.cancel();
                      props.onHave(e.target.value);
                    }}
                    // It wraps like a paragraph but stays one answer: Enter sends the form.
                    onKeyDown={(e) => {
                      if (e.key !== "Enter" || e.shiftKey || e.nativeEvent.isComposing) return;
                      e.preventDefault();
                      e.currentTarget.form?.requestSubmit();
                    }}
                    placeholder={t.havePlaceholder}
                    className={cn("min-h-[1lh] short:max-h-[2lh]", props.error ? "max-h-[3lh] shorter:max-h-[1lh]" : "max-h-[4lh]")}
                  />
                </span>
              </label>
              <VoiceButton
                voice={voice}
                label={t.speakHave}
                field="have"
                value={props.have}
                onChange={props.onHave}
                textarea={haveRef}
                className="absolute right-2 bottom-2 short:bottom-[5px]"
              />
              <VoiceLanguageMenu voice={voice} className="absolute right-11 bottom-2 short:bottom-[5px]" />
            </div>
            <VoiceError voice={voice} field="have" />
          </div>

          {props.error && (
            <Notice tone="error" title={t.errorTitle} action={{ label: t.tryDemo, onClick: props.onDemo }}>
              {props.error}
            </Notice>
          )}

          <div className="flex flex-wrap items-center gap-x-4 gap-y-2.5">
            <Button type="submit" size="xl" className="w-full short:h-11 sm:w-fit" disabled={props.loading}>
              {props.loading ? <Loader2 className="animate-spin" /> : null}
              {props.loading ? t.looking : t.submit}
              {!props.loading && <ArrowRight className="transition-transform group-hover/button:translate-x-0.5" />}
            </Button>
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

/** "Start as a real person": fills the form with a persona's goal, what they have, and their survey and network. */
function PersonaMenu(props: { current: { id: string; label: string } | null; onPick: (ex: Example) => void }) {
  const current = EXAMPLES.find((ex) => ex.personaId === props.current?.id);
  const currentName = current?.label.split(" · ")[0];
  const t = useT().goal;
  const tr = useTr();
  return (
    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 lg:mb-1 short:mb-0">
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
