"use client";

import { Popover } from "@base-ui/react/popover";
import { Check, Copy, Info, Loader2, Undo2 } from "lucide-react";
import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import type { Draft } from "@/lib/draft-history";
import { hopCaption } from "@/lib/hop-label";
import type { SiteLang } from "@/lib/site-language";
import { CONTACT_COLOR, type Match } from "@/lib/types";
import { cn } from "@/lib/utils";
import { useT, useTr } from "./i18n";
import { LanguageMenu } from "./language-menu";
import { LoadingSteps } from "./loading-steps";
import { lensMeta } from "./match-card";
import { Notice } from "./notice";
import { Planet } from "./planet";
import { useSiteLang } from "./site-language";

/**
 * What to ask Claude to do with the draft: the fields /api/intro takes, or the language to put it in.
 * `own`: typed by them, not a shortcut button, so what it asks for stays through later rewrites.
 */
export type DraftChange = { shorter: true } | { instruction: string; own?: true } | { lang: SiteLang };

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

/** "Irene C." → "Irene", to close a sentence without two full stops. */
const firstName = (name: string) => name.replace(/\s+\S\.$/, "");

/** Your contact on the way to this person, when the path goes through one. */
export const goBetween = (m: Match) => (m.warmPath?.hops.length === 3 ? m.warmPath.hops[1] : null);

// The instructions go to Claude, so they stay in English; the buttons say them in the page's language.
const SHORTCUTS: { label: "shorter" | "warmer" | "moreDirect"; change: DraftChange }[] = [
  { label: "shorter", change: { shorter: true } },
  { label: "warmer", change: { instruction: "Make it warmer and friendlier, without flattery." } },
  { label: "moreDirect", change: { instruction: "Make it more direct: get to the point sooner." } },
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
            <div className="flex min-h-0 flex-1 flex-col gap-6 overflow-y-auto px-5 pt-1 pb-5 short:gap-5 sm:px-6 shorter:gap-4 shorter:pb-4">
              <DraftEditor state={state} {...props} />
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

/** Who it's for. Why them and what to offer are on the card they came from. */
function Recipient({ state: { match: m, mode } }: { state: IntroState }) {
  const { color } = lensMeta(m);
  const via = goBetween(m);
  // Each hop says how it is known by the one before it, so how your contact knows the match is on the match's own hop.
  const viaDetail = via ? hopCaption(m.warmPath!.hops[2]) : undefined;
  const reconnect = mode === "reconnect" && via;
  const t = useT().intro;
  const tr = useTr();
  return (
    <header className="shrink-0 px-5 pt-4 pb-3 sm:px-6 shorter:pt-3 shorter:pb-2">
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
            {reconnect ? t.reconnectWith(via.name) : via ? t.askFor(via.name) : t.messageTo(m.name)}
          </DialogTitle>
          <DialogDescription className="type-caption">
            {reconnect
              ? t.justHello(m.name)
              : via
                ? `${t.knows(m.name)}${viaDetail ? ` (${tr(viaDetail)})` : ""}`
                : `${tr(m.role)}, ${m.city}`}
          </DialogDescription>
        </div>
      </div>
    </header>
  );
}

function DraftEditor({ state, ...props }: EditorProps) {
  /** The last text they tried to copy. Once the draft changes, it no longer counts as copied. */
  const [copy, setCopy] = useState<{ text: string; ok: boolean } | null>(null);
  const [ask, setAsk] = useState("");
  const { draft, rewriting, failed } = state;
  const text = draft?.text ?? "";
  const blank = !text.trim();
  const locked = blank || !!rewriting;
  const copyButton = useRef<HTMLButtonElement>(null);
  const t = useT().intro;
  const copied = !blank && copy?.text === text ? copy : null;
  const pageLang = useSiteLang();
  const recipient = goBetween(state.match) ?? state.match;

  const change = async (c: DraftChange) => {
    if (locked) return;
    const done = await props.onChange(c);
    // What they asked for stays in the box until it's done, unless they're already writing the next change.
    if (done && "instruction" in c) setAsk((now) => (now.trim() === c.instruction ? "" : now));
  };

  const copyDraft = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopy({ text, ok: true });
    } catch {
      setCopy({ text, ok: false }); // the browser can refuse, and they'd paste something else without knowing
    }
  };

  if (state.error)
    return (
      <Notice tone="error" title={t.writeFailed} action={{ label: t.tryAgain, onClick: props.onRetry }}>
        {state.error}
      </Notice>
    );

  return (
    <>
      <div className="flex flex-1 flex-col gap-3">
        <div className="field flex! flex-1 flex-col" aria-busy={!draft || !!rewriting}>
          {draft ? (
            <textarea
              aria-label={t.yourDraft}
              lang={draft.lang}
              value={text}
              readOnly={!!rewriting}
              onChange={(e) => props.onType(e.target.value)}
              onBlur={props.onDoneTyping}
              className={cn("min-h-[5lh] flex-1 transition-opacity sm:max-h-[max(5lh,38dvh)]", rewriting && "opacity-60")}
            />
          ) : (
            <div className="min-h-[7.75rem] space-y-3 pr-3">
              <LoadingSteps steps={props.loadingSteps} />
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-4 w-11/12" />
              <Skeleton className="h-4 w-3/5" />
            </div>
          )}
        </div>
        {/* Copying is how the message leaves the app, so it's the one filled button here. On a phone, what happened goes under it. */}
        <div className="flex flex-wrap items-center gap-x-1.5 gap-y-2">
          <Button ref={copyButton} className="h-10 gap-2 px-5 max-sm:flex-1" disabled={blank} onClick={copyDraft}>
            {copied?.ok ? <Check /> : <Copy />}
            {t.copy}
          </Button>
          <HowToSend />
          <div className="type-caption min-h-[1lh] text-pretty text-muted-foreground max-sm:order-last max-sm:basis-full sm:flex-1">
            {rewriting ? (
              <LoadingSteps steps={props.loadingSteps} className="text-foreground" />
            ) : (
              <>
                <p role="status" className="font-medium text-primary">
                  {copied?.ok && t.copied(firstName(recipient.name))}
                </p>
                {copied?.ok === false && <p role="alert">{t.copyFailed}</p>}
              </>
            )}
          </div>
          {draft && draft.past.length > 0 && (
            <Button
              variant="ghost"
              size="icon-lg"
              aria-label={t.undo}
              title={t.undo}
              className="text-muted-foreground aria-disabled:pointer-events-none aria-disabled:opacity-50"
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
      </div>

      {failed && (
        <Notice
          tone="error"
          title={t.changeFailed}
          action={{ label: t.tryAgain, onClick: () => change(failed.change) }}
        >
          {failed.message}
        </Notice>
      )}

      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (ask.trim()) change({ instruction: ask.trim(), own: true });
        }}
      >
        <div className="field flex! items-end gap-1 pr-1.5!">
          <textarea
            aria-label={t.whatToChange}
            rows={1}
            value={ask}
            maxLength={MAX_INSTRUCTION}
            enterKeyHint="done"
            onChange={(e) => setAsk(e.target.value)}
            // It wraps like a paragraph but stays one request: Enter asks for it.
            onKeyDown={(e) => {
              if (e.key !== "Enter" || e.shiftKey || e.nativeEvent.isComposing) return;
              e.preventDefault();
              e.currentTarget.form?.requestSubmit();
            }}
            placeholder={t.whatToChange}
            className="max-h-[3lh] min-h-[1lh] min-w-0 flex-1"
          />
          {/* In words and without fill: an arrow here looked like sending the message. */}
          {ask.trim() && (
            <Button type="submit" variant="outline" className="-my-1.5 h-9 px-4" disabled={locked}>
              {rewriting && "instruction" in rewriting.change && <Loader2 className="animate-spin" />}
              {t.change}
            </Button>
          )}
        </div>
        <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
          {SHORTCUTS.map((s) => (
            <Button
              key={s.label}
              variant="outline"
              className="h-7.5 px-3 text-[0.8125rem] aria-disabled:pointer-events-none aria-disabled:opacity-50"
              focusableWhenDisabled
              disabled={locked}
              onClick={() => change(s.change)}
            >
              {t[s.label]}
            </Button>
          ))}
          <LanguageMenu
            heading={t.language}
            label={t.language}
            value={draft?.lang ?? pageLang}
            onPick={(lang) => lang !== draft?.lang && change({ lang })}
            globe
            fullName
            disabled={locked}
            className="-mr-2 ml-auto h-7.5"
          />
        </div>
      </form>
    </>
  );
}

/** The app never sends anything, said to whoever wonders. A tap opens it, as there's no hover on a phone. */
function HowToSend() {
  const t = useT().intro;
  return (
    <Popover.Root>
      <Popover.Trigger
        openOnHover
        delay={150}
        render={<Button variant="ghost" size="icon-lg" className="text-muted-foreground" aria-label={t.howToSend} />}
      >
        <Info className="size-4.5" />
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Positioner side="bottom" sideOffset={6} collisionPadding={12} className="z-50">
          <Popover.Popup className="glass w-72 max-w-[calc(100vw-1.5rem)] rounded-2xl! px-4 py-3 outline-none transition-opacity duration-150 [--fill:88%] data-ending-style:opacity-0 data-starting-style:opacity-0">
            <Popover.Title className="text-sm font-semibold">{t.howToSend}</Popover.Title>
            <Popover.Description className="type-caption mt-0.5 text-pretty text-muted-foreground">{t.howToSendText}</Popover.Description>
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}
