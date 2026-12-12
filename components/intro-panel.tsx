"use client";

import { ArrowUp, Check, ChevronDown, Copy, Loader2, Undo2 } from "lucide-react";
import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import type { Draft } from "@/lib/draft-history";
import { hopCaption } from "@/lib/hop-label";
import { CONTACT_COLOR, type Match } from "@/lib/types";
import { cn } from "@/lib/utils";
import { LoadingSteps } from "./loading-steps";
import { lensMeta } from "./match-card";
import { Notice } from "./notice";
import { Planet } from "./planet";

/** What to ask Claude to do with the draft: the same fields /api/intro takes. */
export type DraftChange = { shorter: true } | { instruction: string };

export type IntroState = {
  match: Match;
  /** "reconnect" writes to your contact on the way to the match (#9), and asks for nothing. */
  mode: "intro" | "reconnect";
  /** Null until the first version arrives. */
  draft: Draft | null;
  /** The first version couldn't be written. */
  error: string | null;
  /** The change Claude is making now; the draft stays on screen. `saved`: the demo already has it. */
  rewriting: { change: DraftChange; saved: boolean } | null;
  /** The last change that didn't happen, and why. The draft is as it was. */
  failed: { change: DraftChange; message: string } | null;
};

/** Your contact on the way to this person, when the path goes through one. */
export const goBetween = (m: Match) => (m.warmPath?.hops.length === 3 ? m.warmPath.hops[1] : null);

const SHORTCUTS: { label: string; change: DraftChange }[] = [
  { label: "Shorter", change: { shorter: true } },
  { label: "Warmer", change: { instruction: "Make it warmer and friendlier, without flattery." } },
  { label: "More direct", change: { instruction: "Make it more direct: get to the point sooner." } },
];

/** The same limit as /api/intro. */
const MAX_INSTRUCTION = 500;

type EditorProps = {
  state: IntroState;
  /** What to say while Claude writes or rewrites (lib/loading-copy.ts). */
  loadingSteps: string[];
  onRetry: () => void;
  onType: (text: string) => void;
  onDoneTyping: () => void;
  onUndo: () => void;
  /** Resolves to whether the draft changed. */
  onChange: (change: DraftChange) => Promise<boolean>;
};

type PanelProps = Omit<EditorProps, "state"> & { state: IntroState | null; open: boolean; onClose: () => void };

export function IntroPanel({ open, onClose, state, ...props }: PanelProps) {
  const popup = useRef<HTMLDivElement>(null);
  return (
    <Dialog open={open && !!state} onOpenChange={(o) => !o && onClose()}>
      {/* Focus starts on the pop-up itself: the draft may still be on its way, and on a phone its keyboard would cover half of it. */}
      <DialogContent ref={popup} initialFocus={popup} className="glass border-0 [--fill:82%] max-sm:rounded-none! max-sm:before:hidden">
        {state && (
          <>
            <Recipient state={state} />
            <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-5 pt-4 pb-5 short:gap-3 sm:px-6 shorter:pt-3 shorter:pb-4">
              <DraftEditor state={state} {...props} />
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

/** Who it's for. The why stays folded away: the draft is what they came for. */
function Recipient({ state: { match: m, mode } }: { state: IntroState }) {
  const { color } = lensMeta(m);
  const via = goBetween(m);
  // Each hop says how it is known by the one before it, so how your contact knows the match is on the match's own hop.
  const viaDetail = via ? hopCaption(m.warmPath!.hops[2]) : undefined;
  const reconnect = mode === "reconnect" && via;
  return (
    <header
      className="shrink-0 border-b border-border px-5 py-4 sm:px-6 shorter:py-3"
      style={{ "--tone": color } as React.CSSProperties}
    >
      <div className="flex items-center gap-3.5 pr-10">
        <Planet
          id={via?.id ?? m.id}
          color={via ? CONTACT_COLOR : color}
          ringed={!via && m.lens === "wildcard"}
          size={36}
          className="mx-1"
        />
        <div className="min-w-0">
          <DialogTitle className="type-card">
            {reconnect ? `Reconnect with ${via.name}` : via ? `Ask ${via.name} for an intro` : `Message ${m.name}`}
          </DialogTitle>
          <DialogDescription className="type-caption">
            {reconnect
              ? `Just a hello, before you ask about ${m.name}`
              : via
                ? `Knows ${m.name}${viaDetail ? ` (${viaDetail})` : ""}`
                : `${m.role}, ${m.city}`}
          </DialogDescription>
        </div>
      </div>
      <details className="group type-caption mt-2 shorter:mt-1">
        <summary className="flex w-fit cursor-pointer list-none items-center gap-1 rounded-full font-medium text-muted-foreground transition-colors hover:text-foreground [&::-webkit-details-marker]:hidden">
          <span className="group-open:hidden">See more</span>
          <span className="hidden group-open:inline">See less</span>
          <ChevronDown aria-hidden className="size-3.5 transition-transform group-open:rotate-180" />
        </summary>
        <div className="mt-1.5 space-y-1.5 text-pretty text-foreground/90">
          <p>
            <span className="font-semibold text-(--tone)">Why {m.name}</span> {m.why}
          </p>
          {m.giveBack && !reconnect && (
            <p>
              <span className="font-semibold text-(--tone)">What you can offer</span> {m.giveBack}
            </p>
          )}
        </div>
      </details>
    </header>
  );
}

function DraftEditor({ state, ...props }: EditorProps) {
  const [copied, setCopied] = useState<"yes" | "failed" | null>(null);
  const [ask, setAsk] = useState("");
  const { draft, rewriting, failed } = state;
  const text = draft?.text ?? "";
  const blank = !text.trim();
  const locked = blank || !!rewriting;
  const copyButton = useRef<HTMLButtonElement>(null);

  const change = async (c: DraftChange) => {
    if (locked) return;
    const done = await props.onChange(c);
    // What they asked for stays in the box until it's done, unless they're already writing the next change.
    if (done && "instruction" in c) setAsk((now) => (now.trim() === c.instruction ? "" : now));
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied("yes");
      setTimeout(() => setCopied((c) => (c === "yes" ? null : c)), 2000);
    } catch {
      setCopied("failed"); // the browser can refuse, and they'd paste something else without knowing
    }
  };

  if (state.error)
    return (
      <Notice tone="error" title="We couldn't write this message" action={{ label: "Try again", onClick: props.onRetry }}>
        {state.error}
      </Notice>
    );

  return (
    <>
      <div className="flex flex-1 flex-col">
        <div className="mb-2 flex items-baseline justify-between gap-4">
          <label htmlFor="draft" className="type-card">
            Your draft
          </label>
          {rewriting && <LoadingSteps steps={props.loadingSteps} className="text-foreground" />}
        </div>
        <div className={cn("field flex! flex-1", draft ? "pr-1.5!" : "flex-col")} aria-busy={!draft || !!rewriting}>
          {draft ? (
            <>
              <textarea
                id="draft"
                value={text}
                readOnly={!!rewriting}
                onChange={(e) => props.onType(e.target.value)}
                onBlur={props.onDoneTyping}
                className={cn("min-h-[5lh] flex-1 transition-opacity sm:max-h-[max(5lh,38dvh)]", rewriting && "opacity-60")}
              />
              <div className="-mt-1.5 flex shrink-0 flex-col gap-1 short:-mt-1">
                <Button
                  ref={copyButton}
                  variant="ghost"
                  size="icon-lg"
                  aria-label="Copy message"
                  title="Copy message"
                  className={copied === "yes" ? "text-primary hover:text-primary" : undefined}
                  disabled={blank}
                  onClick={copy}
                >
                  {copied === "yes" ? <Check className="size-4.5" /> : <Copy className="size-4.5" />}
                </Button>
                {draft.past.length > 0 && (
                  <Button
                    variant="ghost"
                    size="icon-lg"
                    aria-label="Undo the last change"
                    title="Undo the last change"
                    className="aria-disabled:pointer-events-none aria-disabled:opacity-50"
                    focusableWhenDisabled
                    disabled={!!rewriting}
                    onClick={() => {
                      // The button leaves with the last version to go back to; the keyboard stays beside it.
                      if (draft.past.length === 1) copyButton.current?.focus();
                      props.onUndo();
                    }}
                  >
                    <Undo2 className="size-4.5" />
                  </Button>
                )}
              </div>
            </>
          ) : (
            <div className="min-h-[7.75rem] space-y-3 pr-3">
              <LoadingSteps steps={props.loadingSteps} />
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-4 w-11/12" />
              <Skeleton className="h-4 w-3/5" />
            </div>
          )}
        </div>
        <span role="status" className="sr-only">
          {copied === "yes" && "Copied"}
        </span>
        {copied === "failed" && (
          <p role="alert" className="type-caption mt-2 text-muted-foreground">
            Your browser didn&apos;t let us copy. Select the text and copy it by hand.
          </p>
        )}
      </div>

      {failed && (
        <Notice
          tone="error"
          title="We couldn't make that change. Your draft is safe."
          action={{ label: "Try again", onClick: () => change(failed.change) }}
        >
          {failed.message}
        </Notice>
      )}

      <form
        className="border-t border-border pt-4 short:pt-3"
        onSubmit={(e) => {
          e.preventDefault();
          if (ask.trim()) change({ instruction: ask.trim() });
        }}
      >
        <label htmlFor="draft-change" className="type-card mb-2 block">
          What would you like to change?
        </label>
        <div className="field relative pr-13!">
          <textarea
            id="draft-change"
            rows={1}
            value={ask}
            maxLength={MAX_INSTRUCTION}
            enterKeyHint="send"
            onChange={(e) => setAsk(e.target.value)}
            // It wraps like a paragraph but stays one request: Enter sends it.
            onKeyDown={(e) => {
              if (e.key !== "Enter" || e.shiftKey || e.nativeEvent.isComposing) return;
              e.preventDefault();
              e.currentTarget.form?.requestSubmit();
            }}
            placeholder={state.mode === "reconnect" ? "Make it sound more casual" : "Suggest a video call instead"}
            className="max-h-[3lh] min-h-[1lh]"
          />
          <Button
            type="submit"
            size="icon-lg"
            aria-label="Change the draft"
            className="absolute right-1.5 bottom-1.5 short:bottom-[3px]"
            disabled={locked || !ask.trim()}
          >
            {rewriting ? <Loader2 className="animate-spin" /> : <ArrowUp />}
          </Button>
        </div>
        <div className="mt-2.5 flex flex-wrap gap-2">
          {SHORTCUTS.map((s) => (
            <Button
              key={s.label}
              variant="outline"
              className="h-9 px-4 aria-disabled:pointer-events-none aria-disabled:opacity-50"
              focusableWhenDisabled
              disabled={locked}
              onClick={() => change(s.change)}
            >
              {s.label}
            </Button>
          ))}
        </div>
      </form>
    </>
  );
}
