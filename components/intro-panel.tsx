"use client";

import { Check, Copy, Loader2, Scissors } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import type { Match } from "@/lib/types";
import { lensMeta } from "./match-card";

export type IntroState = {
  match: Match;
  message: string;
  loading: boolean;
  error: string | null;
};

export function IntroPanel(props: {
  state: IntroState | null;
  onClose: () => void;
  onShorter: () => void;
  onEdit: (text: string) => void;
}) {
  const [copied, setCopied] = useState(false);
  const s = props.state;
  const via = s?.match.warmPath?.hops.length === 3 ? s.match.warmPath.hops[1] : null;
  const words = s?.message ? s.message.trim().split(/\s+/).length : 0;

  return (
    <Sheet open={!!s} onOpenChange={(o) => !o && props.onClose()}>
      <SheetContent side="right" className="w-full gap-0 border-border bg-card sm:max-w-md">
        {s && (
          <>
            <SheetHeader className="border-b border-border p-6">
              <SheetTitle className="font-heading text-xl">
                {via ? `Ask ${via.name} for an intro` : `Message ${s.match.name}`}
              </SheetTitle>
              <SheetDescription>
                {via ? (
                  <>
                    {via.name} knows {s.match.name}
                    {via.contexto ? ` (${via.contexto})` : ""}.
                  </>
                ) : (
                  <>No mutual contact, so this goes straight to them.</>
                )}{" "}
                <span style={{ color: lensMeta(s.match).color }}>{lensMeta(s.match).label}</span>
              </SheetDescription>
            </SheetHeader>

            <div className="flex flex-1 flex-col gap-4 p-6">
              {s.loading ? (
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <Loader2 className="size-4 animate-spin" /> Writing something a human would send…
                </div>
              ) : s.error ? (
                <p className="text-sm text-destructive">{s.error}</p>
              ) : (
                <>
                  <textarea
                    value={s.message}
                    onChange={(e) => props.onEdit(e.target.value)}
                    className="field-sizing-content min-h-48 w-full resize-none rounded-xl border border-border bg-background/60 p-4 text-[15px] leading-relaxed outline-none focus:border-primary/60"
                  />
                  <p className="text-xs text-muted-foreground">{words} words</p>
                </>
              )}

              <div className="mt-auto flex gap-2">
                <Button
                  disabled={s.loading || !s.message}
                  onClick={async () => {
                    await navigator.clipboard.writeText(s.message);
                    setCopied(true);
                    setTimeout(() => setCopied(false), 1500);
                  }}
                >
                  {copied ? <Check /> : <Copy />} {copied ? "Copied" : "Copy"}
                </Button>
                <Button variant="outline" disabled={s.loading || !s.message} onClick={props.onShorter}>
                  <Scissors /> Make it shorter
                </Button>
              </div>
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}
