"use client";

import { Menu } from "@base-ui/react/menu";
import { Check, ChevronDown } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { DEMO_PERSONAS, exampleFor } from "@/lib/examples";
import { cn } from "@/lib/utils";
import { Wordmark } from "./brand";
import { useT, useTr } from "./i18n";
import { LanguageMenu } from "./language-menu";
import { setSiteLang, useSiteLang } from "./site-language";

/** Goal and Background are one question each. */
export type Step = "goal" | "have" | "gaps" | "universe";
const STEPS: Step[] = ["goal", "have", "gaps", "universe"];

export function Header(props: {
  step: Step;
  reachable: Record<Step, boolean>;
  onStep: (s: Step) => void;
  /** Load a persona's demo bundle (one of DEMO_PERSONAS). */
  onDemo: (personaId: string) => void;
  demoActive: boolean;
  demoLoading: boolean;
  /** The persona whose demo bundle is loaded, if any. */
  demoPersona?: string | null;
  /** The logged-in person's name, or null when nobody is logged in. */
  accountName?: string | null;
}) {
  const current = props.demoActive ? props.demoPersona : null;
  const t = useT().header;
  const lang = useSiteLang();
  return (
    // No bar behind it: the parts float in the corners of the window, with a little shade where the
    // galaxy passes under them. It scrolls away with the page, so no content slides beneath it, and
    // the space between the parts lets clicks through to the Universe graph.
    <div className="pointer-events-none relative z-30 h-(--header-height) shrink-0 bg-linear-to-b from-background/80 to-transparent px-4 pt-4 shorter:pt-2.5 md:px-6">
      <header className="grid h-15 shorter:h-13 grid-cols-[1fr_auto] items-center gap-x-4 *:pointer-events-auto md:grid-cols-[1fr_auto_1fr] md:pl-2">
        <button
          onClick={() => props.onStep("goal")}
          aria-label={t.home}
          className="w-fit rounded-full"
        >
          <Wordmark compact={props.demoActive} />
        </button>

        <Steps step={props.step} reachable={props.reachable} onStep={props.onStep} />

        <div className="flex items-center justify-end gap-4 justify-self-end">
          {props.demoActive && (
            <span className="type-caption flex items-center gap-2 whitespace-nowrap text-muted-foreground sm:max-xl:hidden">
              <span className="size-1.5 rounded-full bg-[var(--wildcard)]" />
              {current ? t.demoOf(personaName(current)) : t.demoData}
            </span>
          )}
          {/* The page's language: the interface, what it shows, the drafts and the microphone. */}
          <LanguageMenu heading={t.language} label={t.languageLabel} value={lang} onPick={setSiteLang} globe className="-mr-2 h-10 px-3" />
          <DemoMenu current={current ?? null} loading={props.demoLoading} onPick={props.onDemo} />
          <AccountLink name={props.accountName ?? null} />
        </div>
      </header>
    </div>
  );
}

/**
 * Where you are on the way: done, current and still to come. These are steps, not pages, so only
 * the ones you've reached can be clicked; the rest are plain text.
 */
function Steps(props: { step: Step; reachable: Record<Step, boolean>; onStep: (s: Step) => void }) {
  const t = useT().header;
  const at = STEPS.indexOf(props.step);
  return (
    <nav aria-label={t.stepsLabel} className="hidden md:block">
      <ol className="flex items-center">
        {STEPS.map((s, i) => {
          const done = i < at;
          const current = i === at;
          const inside = (
            <>
              <span
                aria-hidden
                className={cn(
                  "grid size-6 place-items-center rounded-full border text-xs font-semibold tabular-nums transition-colors duration-300",
                  current
                    ? "border-primary bg-primary text-primary-foreground"
                    : done
                      ? "border-primary/70 bg-primary/15 text-primary"
                      : "border-foreground/40",
                )}
              >
                {done ? <Check className="size-3.5" strokeWidth={3} /> : i + 1}
              </span>
              <span className={cn(!current && "max-lg:sr-only")}>{t.steps[s]}</span>
            </>
          );
          const look = "flex items-center gap-2 rounded-full text-sm font-medium whitespace-nowrap transition-colors";
          return (
            <li key={s} className="flex items-center">
              {i > 0 && (
                <span
                  aria-hidden
                  className={cn("mx-2.5 h-px w-4 transition-colors duration-300 xl:mx-3 xl:w-8", i <= at ? "bg-primary/70" : "bg-foreground/30")}
                />
              )}
              {!current && props.reachable[s] ? (
                <button type="button" onClick={() => props.onStep(s)} className={cn(look, "py-2 text-muted-foreground hover:text-foreground")}>
                  {inside}
                </button>
              ) : (
                <span aria-current={current ? "step" : undefined} className={cn(look, "py-2", current ? "text-foreground" : "text-foreground/60")}>
                  {inside}
                </span>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

/** Logged in: their initials, to the profile. Logged out: "Log in". */
function AccountLink({ name }: { name: string | null }) {
  const t = useT().account;
  if (!name) {
    return (
      <Link href="/login" className="type-body rounded-full px-1 font-medium whitespace-nowrap text-foreground/80 hover:text-foreground">
        {t.logIn}
      </Link>
    );
  }
  const initials = name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join("");
  return (
    <Link
      href="/profile"
      title={`${t.profile}: ${name}`}
      aria-label={`${t.profile}: ${name}`}
      className="grid size-10 shrink-0 place-items-center rounded-full bg-primary/20 text-sm font-semibold text-primary ring-1 ring-primary/40 hover:bg-primary/30"
    >
      {initials || "?"}
    </Link>
  );
}

/** "Sergio T. · audiovisual producer → fiction, Madrid" → name and description. */
function personaParts(id: string): { name: string; about: string } {
  const [name, ...rest] = (exampleFor(id)?.label ?? id).split(" · ");
  return { name, about: rest.join(" · ") };
}
const personaName = (id: string) => personaParts(id).name;

/** The Demo button: a small menu of the personas with a precomputed bundle (DEMO_PERSONAS). */
function DemoMenu(props: { current: string | null; loading: boolean; onPick: (personaId: string) => void }) {
  const t = useT().header;
  const tr = useTr();
  return (
    <Menu.Root>
      <Menu.Trigger
        disabled={props.loading}
        render={
          <Button variant="outline" className="h-10 gap-1.5 pr-4 pl-5">
            {t.demo} <ChevronDown className="size-4 opacity-70" aria-hidden />
          </Button>
        }
      />
      <Menu.Portal>
        <Menu.Positioner side="bottom" align="end" sideOffset={8} className="z-50">
          <Menu.Popup className="glass min-w-64 rounded-2xl! p-1.5 outline-none transition-[opacity,transform] duration-150 data-ending-style:scale-95 data-ending-style:opacity-0 data-starting-style:scale-95 data-starting-style:opacity-0">
            <p className="type-caption px-3 pt-1.5 pb-1 text-muted-foreground">{t.tryDemoAs}</p>
            {/* Controlled by the loaded bundle; picking the current persona again restarts its demo. */}
            <Menu.RadioGroup value={props.current ?? ""}>
              {DEMO_PERSONAS.map((id) => {
                const { name, about } = personaParts(id);
                return (
                  <Menu.RadioItem
                    key={id}
                    value={id}
                    closeOnClick
                    onClick={() => props.onPick(id)}
                    className="grid cursor-default grid-cols-[1.25rem_1fr] items-start gap-x-2 rounded-xl px-3 py-2 outline-none select-none data-highlighted:bg-foreground/10"
                  >
                    <Menu.RadioItemIndicator className="mt-0.5">
                      <Check className="size-4" strokeWidth={2.5} aria-hidden />
                    </Menu.RadioItemIndicator>
                    <span className="col-start-2 min-w-0">
                      <span className="type-card block">{name}</span>
                      {about && <span className="type-caption block text-muted-foreground">{tr(about)}</span>}
                    </span>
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
