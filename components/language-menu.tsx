"use client";

import { Menu } from "@base-ui/react/menu";
import { Check, ChevronDown, Globe } from "lucide-react";
import { VOICE_LANGS } from "@/lib/dictation";
import { voiceLangFor, type SiteLang } from "@/lib/site-language";
import { cn } from "@/lib/utils";
import { setSiteLang, useSiteLang } from "./site-language";

/**
 * "ES ▾", opening a menu of the languages by their own names. Every copy edits the same choice
 * (components/site-language.ts): the header's, and the one beside each microphone.
 */
export function LanguageMenu(props: {
  /** What the choice is for, said as the menu's heading and the button's name: "Speak in", "Language". */
  heading: string;
  label: string;
  globe?: boolean;
  /** Called before the choice changes (the microphone stops first: it can't switch language halfway). */
  onPick?: (next: SiteLang) => void;
  className?: string;
}) {
  const lang = useSiteLang();
  const current = VOICE_LANGS.find((l) => l.code === voiceLangFor(lang)) ?? VOICE_LANGS[0];
  return (
    <Menu.Root>
      <Menu.Trigger
        aria-label={`${props.label}: ${current.name}`}
        title={`${props.label}: ${current.name}`}
        className={cn(
          "type-caption flex h-9 items-center gap-0.5 rounded-full px-2 font-medium text-muted-foreground transition-colors outline-none hover:bg-foreground/12 hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 data-popup-open:bg-foreground/14 data-popup-open:text-foreground",
          props.className,
        )}
      >
        {props.globe && <Globe className="mr-1 size-4 max-lg:hidden" aria-hidden />}
        <span aria-hidden>{current.short}</span>
        <ChevronDown className="size-3 opacity-70" aria-hidden />
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Positioner side="bottom" align="end" sideOffset={6} className="z-50">
          <Menu.Popup className="glass min-w-40 rounded-2xl! p-1.5 outline-none transition-[opacity,transform] duration-150 data-ending-style:scale-95 data-ending-style:opacity-0 data-starting-style:scale-95 data-starting-style:opacity-0">
            <p className="type-caption px-3 pt-1 pb-1 text-muted-foreground">{props.heading}</p>
            <Menu.RadioGroup
              value={lang}
              onValueChange={(v: SiteLang) => {
                props.onPick?.(v);
                setSiteLang(v);
              }}
            >
              {VOICE_LANGS.map((l) => {
                const code = l.code.slice(0, 2);
                return (
                  <Menu.RadioItem
                    key={code}
                    value={code}
                    lang={code}
                    closeOnClick
                    className="grid cursor-default grid-cols-[1.25rem_1fr] items-center gap-x-1.5 rounded-xl px-3 py-1.5 text-sm outline-none select-none data-highlighted:bg-foreground/10"
                  >
                    <Menu.RadioItemIndicator>
                      <Check className="size-4" strokeWidth={2.5} aria-hidden />
                    </Menu.RadioItemIndicator>
                    <span className="col-start-2">{l.name}</span>
                  </Menu.RadioItem>
                );
              })}
            </Menu.RadioGroup>
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  );
}
