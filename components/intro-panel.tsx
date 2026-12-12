"use client";

import { Check, Copy, Scissors } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import type { Match } from "@/lib/types";
import { lensMeta } from "./match-card";
import { Notice } from "./notice";

export type IntroState = {
  match: Match;
  message: string;
  loading: boolean;
  error: string | null;
};

/** An outgoing message: right-aligned, with the sender's corner squared off. */
const BUBBLE =
  "animate-rise self-end rounded-3xl rounded-br-md bg-[color-mix(in_srgb,var(--primary)_34%,var(--card))] text-foreground";

const initials = (name: string) =>
  name
    .split(/\s+/)
    .map((w) => w[0])
    .slice(0, 2)
    .join("");

export function IntroPanel(props: {
  state: IntroState | null;
  onClose: () => void;
  onShorter: () => void;
  onRetry: () => void;
  onEdit: (text: string) => void;
}) {
  const [copied, setCopied] = useState(false);
  const s = props.state;
  const via = s?.match.warmPath?.hops.length === 3 ? s.match.warmPath.hops[1] : null;
  const words = s?.message ? s.message.trim().split(/\s+/).length : 0;

  return (
    <Sheet open={!!s} onOpenChange={(o) => !o && props.onClose()}>
      <SheetContent side="right" className="gap-0 border-border bg-card data-[side=right]:w-full data-[side=right]:sm:max-w-md">
        {s && (
          <>
            {/* Reads like the top of a chat: who you're writing to, and why them. */}
            <SheetHeader className="flex-row items-center gap-3.5 border-b border-border p-5 pr-14">
              <span
                aria-hidden
                style={{ "--tone": via ? "var(--primary)" : lensMeta(s.match).color } as React.CSSProperties}
                className="flex size-11 shrink-0 items-center justify-center rounded-full bg-[color-mix(in_srgb,var(--tone)_22%,transparent)] font-heading font-semibold text-(--tone)"
              >
                {initials(via?.name ?? s.match.name)}
              </span>
              <div className="min-w-0">
                <SheetTitle className="type-card">{via ? `Ask ${via.name} for an intro` : `Message ${s.match.name}`}</SheetTitle>
                <SheetDescription className="type-caption">
                  {via
                    ? `Knows ${s.match.name}${via.contexto ? ` (${via.contexto})` : ""}`
                    : "No mutual contact, so this goes straight to them"}
                </SheetDescription>
              </div>
            </SheetHeader>

            <div className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto bg-(--panel) p-5">
              {s.error ? (
                <Notice tone="error" title="We couldn't write this message" action={{ label: "Try again", onClick: props.onRetry }}>
                  {s.error}
                </Notice>
              ) : s.loading ? (
                <div role="status" className={`${BUBBLE} mt-auto flex w-fit items-center gap-1.5 px-4 py-4`}>
                  <span className="sr-only">Writing your message…</span>
                  {[0, 1, 2].map((i) => (
                    <span
                      key={i}
                      style={{ "--i": i } as React.CSSProperties}
                      className="size-2 animate-typing rounded-full bg-foreground"
                    />
                  ))}
                </div>
              ) : (
                <>
                  <textarea
                    aria-label="Your message"
                    value={s.message}
                    onChange={(e) => props.onEdit(e.target.value)}
                    className={`${BUBBLE} mt-auto field-sizing-content min-h-24 w-[92%] shrink-0 resize-none px-4 py-3 text-base leading-relaxed`}
                  />
                  <p className="type-caption self-end text-muted-foreground">{words} words. Click the message to edit it.</p>
                </>
              )}
            </div>

            <div className="flex gap-2 border-t border-border p-5">
              <Button
                className="h-10 px-4"
                disabled={s.loading || !s.message}
                onClick={async () => {
                  await navigator.clipboard.writeText(s.message);
                  setCopied(true);
                  setTimeout(() => setCopied(false), 1500);
                }}
              >
                {copied ? <Check /> : <Copy />} {copied ? "Copied" : "Copy message"}
              </Button>
              <Button variant="outline" className="h-10 px-4" disabled={s.loading || !s.message} onClick={props.onShorter}>
                <Scissors /> Make it shorter
              </Button>
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}
