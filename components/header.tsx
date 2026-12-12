"use client";

import { Menu } from "@base-ui/react/menu";
import { Check, ChevronDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DEMO_PERSONAS, exampleFor } from "@/lib/examples";
import { cn } from "@/lib/utils";
import { Wordmark } from "./brand";
import { LanguageMenu } from "./language-menu";

export type Step = "goal" | "gaps" | "universe";
const STEPS: { id: Step; label: string }[] = [
  { id: "goal", label: "Goal" },
  { id: "gaps", label: "Gaps" },
  { id: "universe", label: "Universe" },
];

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
}) {
  const current = props.demoActive ? props.demoPersona : null;
  return (
    <div className="sticky top-0 z-30 h-(--header-height) shrink-0 px-4 pt-4 shorter:pt-2.5 lg:px-6">
      <header className="glass relative mx-auto grid h-15 shorter:h-13 max-w-[80rem] grid-cols-[1fr_auto] items-center rounded-full! pr-2.5 pl-5 sm:grid-cols-[1fr_auto_1fr]">
        <button
          onClick={() => props.onStep("goal")}
          aria-label="Talent Universe, back to your goal"
          className="w-fit rounded-full"
        >
          <Wordmark compact={props.demoActive} />
        </button>

        <nav aria-label="Steps" className="hidden items-center gap-1 sm:flex">
          {STEPS.map((s) => {
            const current = props.step === s.id;
            return (
              <button
                key={s.id}
                disabled={!props.reachable[s.id]}
                aria-current={current ? "step" : undefined}
                onClick={() => props.onStep(s.id)}
                className={cn(
                  "rounded-full px-4 py-2 text-sm font-medium transition-colors disabled:text-foreground/55",
                  current ? "bg-foreground/12 text-foreground" : "text-muted-foreground enabled:hover:text-foreground",
                )}
              >
                {s.label}
              </button>
            );
          })}
        </nav>

        <div className="flex items-center justify-end gap-4">
          {props.demoActive && (
            <span className="type-caption flex items-center gap-2 whitespace-nowrap text-muted-foreground sm:max-lg:hidden">
              <span className="size-1.5 rounded-full bg-[var(--wildcard)]" />
              {current ? `Demo: ${personaName(current)}` : "Demo data"}
            </span>
          )}
          {/* The page's language: drafts are written in it and the microphone listens in it. */}
          <LanguageMenu heading="Drafts and voice in" label="Page language" globe className="-mr-2 h-10 px-3" />
          <DemoMenu current={current ?? null} loading={props.demoLoading} onPick={props.onDemo} />
        </div>
      </header>
    </div>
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
  return (
    <Menu.Root>
      <Menu.Trigger
        disabled={props.loading}
        render={
          <Button variant="outline" className="h-10 gap-1.5 pr-4 pl-5">
            Demo <ChevronDown className="size-4 opacity-70" aria-hidden />
          </Button>
        }
      />
      <Menu.Portal>
        <Menu.Positioner side="bottom" align="end" sideOffset={8} className="z-50">
          <Menu.Popup className="glass min-w-64 rounded-2xl! p-1.5 outline-none transition-[opacity,transform] duration-150 data-ending-style:scale-95 data-ending-style:opacity-0 data-starting-style:scale-95 data-starting-style:opacity-0">
            <p className="type-caption px-3 pt-1.5 pb-1 text-muted-foreground">Try the demo as</p>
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
                      {about && <span className="type-caption block text-muted-foreground">{about}</span>}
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
