"use client";

import { ArrowRight, Loader2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EXAMPLES, type Example } from "@/lib/examples";
import { CONTACT_COLOR } from "@/lib/types";
import { Notice } from "./notice";
import { Planet } from "./planet";

const FIELD =
  "type-body block w-full resize-none rounded-[0.875rem] border border-foreground/12 bg-foreground/5 px-3.5 py-2.5 transition-colors outline-none placeholder:text-foreground/45 hover:border-foreground/25 focus:border-primary focus:bg-foreground/8";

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
  return (
    <section className="mx-auto flex w-full max-w-[83rem] flex-1 flex-col justify-between gap-5 px-4 pt-6 pb-5 lg:px-6">
      <div className="my-auto flex w-full flex-col gap-6 lg:pl-2">
        <div className="space-y-3.5">
          <h1 className="type-hero max-w-[11em]">Someone has already solved this.</h1>
          <p className="max-w-[35rem] text-[1.0625rem] leading-normal tracking-[-0.01em] text-pretty text-foreground/75">
            Tell us your goal. We find what&apos;s missing, then the people who got there first, often in industries you
            wouldn&apos;t think to ask.
          </p>
        </div>

        <form
          className="glass relative flex w-full max-w-[36rem] flex-col gap-3.5 p-5 pt-4"
          onSubmit={(e) => {
            e.preventDefault();
            props.onSubmit();
          }}
        >
          <label className="block space-y-1.5">
            <span className="type-label block text-foreground/70">What are you trying to achieve?</span>
            <textarea
              value={props.goal}
              onChange={(e) => props.onGoal(e.target.value)}
              placeholder="Move from nursing into teaching vocational health courses in Valencia"
              rows={2}
              className={`${FIELD} field-sizing-content max-h-36 min-h-[4.2rem]`}
              autoFocus
            />
          </label>
          <label className="block space-y-1.5">
            <span className="type-label block text-foreground/70">What do you already have?</span>
            <textarea
              value={props.have}
              onChange={(e) => props.onHave(e.target.value)}
              // It wraps like a paragraph but stays one answer: Enter sends the form.
              onKeyDown={(e) => {
                if (e.key !== "Enter" || e.shiftKey || e.nativeEvent.isComposing) return;
                e.preventDefault();
                e.currentTarget.form?.requestSubmit();
              }}
              placeholder="Experience, skills, contacts, certificates"
              rows={1}
              className={`${FIELD} field-sizing-content max-h-[4.2rem]`}
            />
          </label>

          {props.error && (
            <Notice tone="error" title="We couldn't look for your gaps" action={{ label: "Try the demo instead", onClick: props.onDemo }}>
              {props.error}
            </Notice>
          )}

          <div className="flex flex-wrap items-center gap-x-4 gap-y-2.5">
            <Button type="submit" size="xl" className="w-full sm:w-fit" disabled={!props.goal.trim() || props.loading}>
              {props.loading ? <Loader2 className="animate-spin" /> : null}
              {props.loading ? "Looking for gaps…" : "Find what I'm missing"}
              {!props.loading && <ArrowRight className="transition-transform group-hover/button:translate-x-0.5" />}
            </Button>
            {props.persona && (
              <p className="type-caption flex animate-rise items-center gap-1 text-foreground/75">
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
        className="glass relative grid items-center gap-1 p-2 lg:grid-cols-[auto_repeat(3,1fr)]"
      >
        <p id="examples-label" className="type-caption px-4 text-foreground/70 max-lg:pt-2 max-lg:pb-1 lg:pr-6">
          Or start as a real person
        </p>
        {EXAMPLES.map((ex) => {
          const [name, about] = ex.label.split(" · ");
          return (
            <button
              key={ex.personaId}
              type="button"
              aria-pressed={props.persona?.id === ex.personaId}
              onClick={() => props.onExample(ex)}
              className="flex items-center gap-3.5 rounded-[1.25rem] px-4 py-2 text-left transition-colors duration-200 hover:bg-foreground/8 aria-pressed:bg-foreground/14"
            >
              <Planet id={ex.personaId} color={CONTACT_COLOR} size={30} />
              <span>
                <span className="type-card block">{name}</span>
                <span className="type-caption block text-foreground/70 first-letter:uppercase">{about}</span>
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
