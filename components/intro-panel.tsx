"use client";

import { Check, Copy, Scissors } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { hopCaption } from "@/lib/hop-label";
import { matchPercent } from "@/lib/graph-layout";
import { CONTACT_COLOR, type Match } from "@/lib/types";
import { LoadingSteps } from "./loading-steps";
import { fitTitle, GiveBack, lensMeta } from "./match-card";
import { Notice } from "./notice";
import { Planet } from "./planet";

export type IntroState = {
  match: Match;
  message: string;
  loading: boolean;
  error: string | null;
  /** "Make it shorter" is running (changes the loading copy). */
  shortening?: boolean;
  /** A reconnect message to a dormant contact (#9), once the UI offers it. */
  mode?: "intro" | "reconnect";
};

/** An outgoing message: right-aligned, with the sender's corner squared off. */
const BUBBLE =
  "animate-rise self-end rounded-3xl rounded-br-md bg-primary bg-[radial-gradient(circle_at_20%_0%,rgb(255_255_255/0.35),transparent_60%)] text-primary-foreground selection:bg-primary-foreground/25";

/** Who the intro is for and why, to keep in mind while editing the message. */
function WhyThem({ match: m, named }: { match: Match; named: boolean }) {
  const { label, color } = lensMeta(m);
  return (
    <section
      aria-label={`Why ${m.name}`}
      className="glass-cell mb-5 shrink-0 p-4 short:mb-3 shorter:mb-2 shorter:px-4 shorter:py-3"
      style={{ "--tone": color } as React.CSSProperties}
    >
      <div className="flex items-start gap-3.5">
        {/* Writing straight to them, the header already shows their planet and name. */}
        {named && <Planet id={m.id} color={color} ringed={m.lens === "wildcard"} size={30} className="mt-1" />}
        <div className="min-w-0 flex-1">
          {named && <p className="type-card">{m.name}</p>}
          <p className={named ? "type-caption text-muted-foreground" : "type-body font-medium"}>{m.role}</p>
          <p className="type-caption text-muted-foreground">{m.city}</p>
        </div>
        <p className="shrink-0 text-right" style={{ color }} title={fitTitle(m)}>
          <span className="type-card block tabular-nums">{matchPercent(m.score) ?? "Wildcard"}</span>
          <span className="type-caption block">{m.lens === "wildcard" ? "via Nova" : label}</span>
        </p>
      </div>
      <p className="type-body mt-3 border-t border-border pt-3 text-pretty shorter:mt-2 shorter:pt-2 text-foreground/90">{m.why}</p>
      {m.giveBack && <GiveBack text={m.giveBack} className="mt-3 shorter:mt-2" />}
    </section>
  );
}

export function IntroPanel(props: {
  state: IntroState | null;
  /** What to say while the message is written (lib/loading-copy.ts). */
  loadingSteps?: string[];
  onClose: () => void;
  onShorter: () => void;
  onRetry: () => void;
  onEdit: (text: string) => void;
}) {
  const [copied, setCopied] = useState(false);
  const s = props.state;
  const via = s?.match.warmPath?.hops.length === 3 ? s.match.warmPath.hops[1] : null;
  // Each hop says how it is known by the one before it, so how your contact knows the match is on the match's own hop.
  const viaDetail = via ? hopCaption(s!.match.warmPath!.hops[2]) : undefined;
  const words = s?.message ? s.message.trim().split(/\s+/).length : 0;

  return (
    <Sheet open={!!s} onOpenChange={(o) => !o && props.onClose()}>
      <SheetContent side="right" className="glass gap-0 overflow-hidden border-0! [--fill:78%] data-[side=right]:inset-y-3 data-[side=right]:right-3 data-[side=right]:h-auto data-[side=right]:w-[calc(100%-1.5rem)] data-[side=right]:sm:max-w-md data-[side=right]:sm:shorter:max-w-xl">
        {s && (
          <>
            {/* Reads like the top of a chat: who you're writing to, and why them. */}
            <SheetHeader className="flex-row items-center gap-3.5 border-b border-border p-5 pr-14 shorter:py-3">
              <Planet
                id={via?.id ?? s.match.id}
                color={via ? CONTACT_COLOR : lensMeta(s.match).color}
                ringed={!via && s.match.lens === "wildcard"}
                size={40}
                className="mx-1"
              />
              <div className="min-w-0">
                <SheetTitle className="type-card">{via ? `Ask ${via.name} for an intro` : `Message ${s.match.name}`}</SheetTitle>
                <SheetDescription className="type-caption">
                  {via
                    ? `Knows ${s.match.name}${viaDetail ? ` (${viaDetail})` : ""}`
                    : "No mutual contact, so this goes straight to them"}
                </SheetDescription>
              </div>
            </SheetHeader>

            <div className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto p-5 short:py-4 shorter:py-3">
              <WhyThem match={s.match} named={!!via} />
              {s.error ? (
                <Notice tone="error" title="We couldn't write this message" action={{ label: "Try again", onClick: props.onRetry }}>
                  {s.error}
                </Notice>
              ) : s.loading ? (
                <>
                  {/* The caption is the live region; the typing dots are decoration. */}
                  <LoadingSteps
                    steps={props.loadingSteps?.length ? props.loadingSteps : ["Writing your message…"]}
                    className="mt-auto self-end text-right"
                  />
                  <div aria-hidden className={`${BUBBLE} flex w-fit items-center gap-1.5 px-4 py-4`}>
                    {[0, 1, 2].map((i) => (
                      <span
                        key={i}
                        style={{ "--i": i } as React.CSSProperties}
                        className="size-2 animate-typing rounded-full bg-primary-foreground"
                      />
                    ))}
                  </div>
                </>
              ) : (
                <>
                  <textarea
                    aria-label="Your message"
                    value={s.message}
                    onChange={(e) => props.onEdit(e.target.value)}
                    className={`${BUBBLE} mt-auto field-sizing-content min-h-24 w-[92%] shrink-0 resize-none px-4 py-3 text-base leading-relaxed shorter:leading-normal`}
                  />
                  <p className="type-caption self-end text-muted-foreground">{words} words. Click the message to edit it.</p>
                </>
              )}
            </div>

            <div className="flex gap-2 border-t border-border p-5 shorter:py-3">
              <Button
                className="h-10 px-5 max-sm:flex-1 max-sm:px-2"
                disabled={s.loading || !s.message}
                onClick={async () => {
                  await navigator.clipboard.writeText(s.message);
                  setCopied(true);
                  setTimeout(() => setCopied(false), 1500);
                }}
              >
                {copied ? <Check /> : <Copy />} {copied ? "Copied" : "Copy message"}
              </Button>
              <Button variant="outline" className="h-10 px-5 max-sm:flex-1 max-sm:px-2" disabled={s.loading || !s.message} onClick={props.onShorter}>
                <Scissors /> Make it shorter
              </Button>
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}
