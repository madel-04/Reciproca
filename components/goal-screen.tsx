"use client";

import { ArrowRight, Loader2, UserRound, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import type { Example } from "@/lib/examples";
import { StepLabel } from "./brand";
import { ExampleOrbit } from "./example-orbit";
import { Notice } from "./notice";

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
    <section className="mx-auto grid w-full max-w-7xl flex-1 grid-cols-1 items-center gap-x-16 gap-y-12 px-6 py-6 lg:grid-cols-2">
      <div className="flex flex-col gap-7">
        <div className="space-y-4">
          <StepLabel step={1}>Your goal</StepLabel>
          <h1 className="type-hero">Someone has already solved this</h1>
          <p className="max-w-[34rem] text-[1.0625rem] leading-relaxed text-muted-foreground">
            Tell us your goal. We find what&apos;s missing, then the people who got there first, often in industries you
            wouldn&apos;t think to ask.
          </p>
        </div>

        <form
          className="flex flex-col gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            props.onSubmit();
          }}
        >
          <div className="space-y-2">
            <label htmlFor="goal" className="type-body block font-medium">
              What are you trying to achieve?
            </label>
            <Textarea
              id="goal"
              value={props.goal}
              onChange={(e) => props.onGoal(e.target.value)}
              placeholder="e.g. Move from nursing into teaching vocational health courses in Valencia"
              className="type-body max-h-48 min-h-24 resize-none rounded-xl bg-card px-4 py-3 md:text-[0.9375rem]"
              autoFocus
            />
          </div>
          <div className="space-y-2">
            <label htmlFor="have" className="type-body block font-medium">
              What do you already have?
            </label>
            <Input
              id="have"
              value={props.have}
              onChange={(e) => props.onHave(e.target.value)}
              placeholder="Experience, skills, contacts, certificates…"
              className="h-12 rounded-xl bg-card px-4 md:text-[0.9375rem]"
            />
          </div>

          {props.error && (
            <Notice tone="error" title="We couldn't look for your gaps" action={{ label: "Try the demo instead", onClick: props.onDemo }}>
              {props.error}
            </Notice>
          )}

          <div className="mt-2 flex flex-wrap items-center gap-x-5 gap-y-3">
            <Button type="submit" size="xl" className="w-full sm:w-fit" disabled={!props.goal.trim() || props.loading}>
              {props.loading ? <Loader2 className="animate-spin" /> : null}
              {props.loading ? "Looking for gaps…" : "Find what I'm missing"}
              {!props.loading && <ArrowRight className="transition-transform group-hover/button:translate-x-0.5" />}
            </Button>
            {props.persona && (
              <p className="type-caption flex animate-rise items-center gap-1.5 text-muted-foreground">
                <UserRound className="size-4 text-primary" /> Using {props.persona.label}&apos;s survey and network
                <button
                  type="button"
                  onClick={props.onClearPersona}
                  aria-label={`Stop using ${props.persona.label}'s data`}
                  className="rounded-full p-1 transition-colors hover:bg-muted hover:text-foreground"
                >
                  <X className="size-3.5" />
                </button>
              </p>
            )}
          </div>
        </form>
      </div>

      <ExampleOrbit selectedId={props.persona?.id ?? null} onPick={props.onExample} />
    </section>
  );
}
