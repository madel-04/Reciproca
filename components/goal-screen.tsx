"use client";

import { ArrowRight, Loader2, UserRound, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { EXAMPLES, type Example } from "@/lib/examples";

export function GoalScreen(props: {
  goal: string;
  have: string;
  personaLabel: string | null;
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
    <section className="mx-auto flex w-full max-w-2xl flex-col gap-8 px-6 py-16">
      <div className="space-y-3">
        <p className="text-sm uppercase tracking-[0.2em] text-primary">Step 1 · Your goal</p>
        <h1 className="text-4xl font-semibold leading-tight sm:text-5xl">What are you trying to achieve?</h1>
        <p className="text-muted-foreground">
          Tell us where you want to go and what you already bring. We&apos;ll find what&apos;s missing, and the people who
          already solved it, often in worlds you wouldn&apos;t think to look.
        </p>
      </div>

      <form
        className="flex flex-col gap-5"
        onSubmit={(e) => {
          e.preventDefault();
          props.onSubmit();
        }}
      >
        <Textarea
          value={props.goal}
          onChange={(e) => props.onGoal(e.target.value)}
          placeholder="e.g. Move from nursing into teaching vocational health courses in Valencia"
          className="min-h-32 resize-none bg-card/60 text-base"
          autoFocus
        />
        <div className="space-y-2">
          <label className="text-sm text-muted-foreground">What you already have</label>
          <Input
            value={props.have}
            onChange={(e) => props.onHave(e.target.value)}
            placeholder="Experience, skills, contacts, certificates…"
            className="h-11 bg-card/60"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs text-muted-foreground">Try a real person:</span>
          {EXAMPLES.map((ex) => (
            <button
              key={ex.personaId}
              type="button"
              onClick={() => props.onExample(ex)}
              className="rounded-full border border-border bg-card/50 px-3 py-1 text-xs text-foreground/90 transition-colors hover:border-primary/60 hover:text-primary"
            >
              {ex.label}
            </button>
          ))}
        </div>

        {props.personaLabel && (
          <div className="flex w-fit items-center gap-2 rounded-full bg-primary/10 px-3 py-1 text-xs text-primary">
            <UserRound className="size-3.5" /> Using {props.personaLabel}&apos;s survey data and network
            <button type="button" onClick={props.onClearPersona} aria-label="Stop using this persona">
              <X className="size-3.5" />
            </button>
          </div>
        )}

        {props.error && (
          <div className="rounded-lg border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm">
            {props.error}{" "}
            <button type="button" className="underline" onClick={props.onDemo}>
              Try the demo instead
            </button>
          </div>
        )}

        <Button type="submit" size="lg" className="h-12 w-full text-base sm:w-fit sm:px-8" disabled={!props.goal.trim() || props.loading}>
          {props.loading ? <Loader2 className="animate-spin" /> : null}
          {props.loading ? "Looking for gaps…" : "Find what I'm missing"}
          {!props.loading && <ArrowRight />}
        </Button>
      </form>
    </section>
  );
}
