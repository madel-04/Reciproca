"use client";

import { ArrowRight, Loader2, X } from "lucide-react";
import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { EXAMPLES, type Example } from "@/lib/examples";
import { CONTACT_COLOR } from "@/lib/types";
import { cn } from "@/lib/utils";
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
  const [goalMissing, setGoalMissing] = useState(false);
  const askForGoal = goalMissing && !props.goal.trim();

  return (
    <section className="mx-auto flex w-full max-w-[83rem] flex-1 flex-col justify-between gap-5 px-4 pt-6 pb-5 short:gap-3 short:pt-2.5 short:pb-3 lg:px-6">
      <div className="my-auto flex w-full flex-col gap-6 short:gap-4 lg:pl-2">
        <div className="space-y-3 short:space-y-2">
          <h1 className={cn("type-hero max-w-[11em] lg:shorter:max-w-none", props.error && "lg:shorter:sr-only")}>The connection you need is closer than you think.</h1>
          {/* An error takes this space instead (and the title's, on a very short window), so the examples below stay in view. */}
          {!props.error && (
            <p className="type-body max-w-[35rem] lg:shorter:hidden text-pretty text-muted-foreground">
              Tell us your goal. We find what&apos;s missing, then the people who got there first, often in industries you
              wouldn&apos;t think to ask.
            </p>
          )}
        </div>

        <form
          className="glass relative flex w-full max-w-[38rem] flex-col gap-5 p-6 pt-5 short:gap-3 short:p-5 short:pt-3.5"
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
          <div className="relative">
            {/* The button is a sibling of the label, so it isn't read out as part of the field's name. */}
            <div className="relative">
              <label className="block">
                <span className="type-lead mb-2 block short:mb-1.5">What are you trying to achieve?</span>
                <span className={cn("field", voice.supported && "pr-24")} data-listening={voice.active?.field === "goal" || undefined}>
                  <textarea
                    ref={goalRef}
                    aria-invalid={askForGoal || undefined}
                    aria-describedby={askForGoal ? "goal-missing" : undefined}
                    value={props.goal}
                    onChange={(e) => {
                      voice.cancel();
                      props.onGoal(e.target.value);
                    }}
                    placeholder="Move from nursing into teaching vocational health courses in Valencia"
                    className={cn("min-h-[2lh]", props.error ? "max-h-[3lh] short:max-h-[2lh]" : "max-h-[4lh] short:max-h-[3lh]")}
                    autoFocus
                  />
                </span>
              </label>
              <VoiceButton
                voice={voice}
                label="Speak your goal"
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
                <span className="type-lead mb-2 block short:mb-1.5">What do you already have?</span>
                <span className={cn("field", voice.supported && "pr-24")} data-listening={voice.active?.field === "have" || undefined}>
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
                    placeholder="Experience, skills, contacts, certificates"
                    className={cn("min-h-[1lh] short:max-h-[2lh]", props.error ? "max-h-[3lh] shorter:max-h-[1lh]" : "max-h-[4lh]")}
                  />
                </span>
              </label>
              <VoiceButton
                voice={voice}
                label="Speak what you already have"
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
            <Notice tone="error" title="We couldn't look for your gaps" action={{ label: "Try the demo instead", onClick: props.onDemo }}>
              {props.error}
            </Notice>
          )}

          <div className="flex flex-wrap items-center gap-x-4 gap-y-2.5">
            <Button type="submit" size="xl" className="w-full short:h-11 sm:w-fit" disabled={props.loading}>
              {props.loading ? <Loader2 className="animate-spin" /> : null}
              {props.loading ? "Looking for gaps…" : "Find what I'm missing"}
              {!props.loading && <ArrowRight className="transition-transform group-hover/button:translate-x-0.5" />}
            </Button>
            {askForGoal && (
              <p id="goal-missing" role="alert" className="type-caption animate-rise text-muted-foreground">
                Write your goal first, or pick a person below.
              </p>
            )}
            {props.persona && !askForGoal && (
              <p className="type-caption flex animate-rise items-center gap-1 text-muted-foreground">
                Using {props.persona.label}&apos;s survey and network
                <button
                  type="button"
                  onClick={props.onClearPersona}
                  aria-label={`Stop using ${props.persona.label}'s data`}
                  className="rounded-full p-1 transition-colors hover:bg-foreground/10 hover:text-foreground"
                >
                  <X className="size-3.5" />
                </button>
              </p>
            )}
          </div>
        </form>
      </div>

      <div
        role="group"
        aria-labelledby="examples-label"
        className="glass relative grid items-center gap-1 p-2 lg:grid-flow-col lg:short:p-1"
      >
        <p id="examples-label" className="type-caption px-4 text-muted-foreground max-lg:pt-2 max-lg:pb-1 lg:pr-6">
          Or start as a real person
        </p>
        {EXAMPLES.map((ex) => {
          const [name, about] = ex.label.split(" · ");
          return (
            <button
              key={ex.personaId}
              type="button"
              aria-pressed={props.persona?.id === ex.personaId}
              onClick={() => {
                voice.cancel();
                props.onExample(ex);
              }}
              className="flex items-center gap-3.5 rounded-[1.25rem] px-4 py-2 text-left lg:short:py-1 transition-colors duration-200 hover:bg-foreground/8 aria-pressed:bg-foreground/14"
            >
              <Planet id={ex.personaId} color={CONTACT_COLOR} size={30} />
              <span>
                <span className="type-card block">{name}</span>
                <span className="type-caption block text-muted-foreground first-letter:uppercase">{about}</span>
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
