"use client";

import { Menu } from "@base-ui/react/menu";
import { Check, ChevronDown, Globe } from "lucide-react";
import { VOICE_LANGS } from "@/lib/dictation";
import { voiceLangFor, type SiteLang } from "@/lib/site-language";
import { cn } from "@/lib/utils";
import { useT } from "./i18n";
import { setSiteLang, useSiteLang } from "./site-language";

/** The page's language (components/site-language.ts), which the microphone and new drafts follow. */
export function PageLanguageMenu({ className }: { className?: string }) {
  const t = useT().header;
  return (
    <LanguageMenu heading={t.language} label={t.languageLabel} value={useSiteLang()} onPick={setSiteLang} globe className={className} />
  );
}

/** "ES ▾", opening a menu of the languages by their own names: the page's (PageLanguageMenu) or one message's. */
export function LanguageMenu(props: {
  /** What the choice is for, said as the menu's heading and the button's name. */
  heading: string;
  label: string;
  value: SiteLang;
  onPick: (lang: SiteLang) => void;
  globe?: boolean;
  /** "Español" instead of "ES". */
  fullName?: boolean;
  disabled?: boolean;
  className?: string;
}) {
  const current = VOICE_LANGS.find((l) => l.code === voiceLangFor(props.value)) ?? VOICE_LANGS[0];
  return (
    <Menu.Root>
      <Menu.Trigger
        disabled={props.disabled}
        aria-label={`${props.label}: ${current.name}`}
        title={`${props.label}: ${current.name}`}
        className={cn(
          "type-caption flex h-9 items-center gap-0.5 rounded-full px-2 font-medium text-muted-foreground transition-colors outline-none hover:bg-foreground/12 hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 data-popup-open:bg-foreground/14 data-popup-open:text-foreground data-disabled:pointer-events-none data-disabled:opacity-50",
          props.className,
        )}
      >
        {props.globe && <Globe className="mr-1 size-4 max-lg:hidden" aria-hidden />}
        <span aria-hidden>{props.fullName ? current.name : current.short}</span>
        <ChevronDown className="size-3 opacity-70" aria-hidden />
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Positioner side="bottom" align="end" sideOffset={6} className="z-50">
          <Menu.Popup className="glass min-w-40 rounded-2xl! p-1.5 outline-none transition-[opacity,transform] duration-150 data-ending-style:scale-95 data-ending-style:opacity-0 data-starting-style:scale-95 data-starting-style:opacity-0">
            <p className="type-caption px-3 pt-1 pb-1 text-muted-foreground">{props.heading}</p>
            <Menu.RadioGroup
              value={props.value}
              onValueChange={(v: SiteLang) => props.onPick(v)}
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
