// The mark: your network is a ring with a gap in it, and the person you're missing is the
// dot that fills it. app/icon.svg and app/favicon.ico are the same drawing.
import { cn } from "@/lib/utils";

export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" fill="none" aria-hidden className={cn("size-7 shrink-0", className)}>
      <path d="M27.34 13.57A11.6 11.6 0 1 1 18.43 4.66" stroke="var(--primary)" strokeWidth="3.2" strokeLinecap="round" />
      <circle cx="16" cy="16" r="3.9" fill="var(--foreground)" />
      <circle cx="24.9" cy="7.1" r="3.5" fill="var(--lens-other)" />
    </svg>
  );
}

/** `compact` drops the name on phones, where the header also has to fit the demo marker. */
export function Wordmark({ compact }: { compact?: boolean }) {
  return (
    <span className="flex items-center gap-2.5">
      <LogoMark />
      <span className={cn("font-heading text-lg leading-none tracking-[-0.03em] whitespace-nowrap", compact && "max-sm:hidden")}>
        <span className="font-normal text-foreground/75">Talent</span> <span className="font-bold">Universe</span>
      </span>
    </span>
  );
}

/** Sits above every screen title. The ring closes as you move through the three steps. */
export function StepLabel({ step, children }: { step: 1 | 2 | 3; children: React.ReactNode }) {
  return (
    <p className="type-caption flex items-center gap-2 font-medium text-muted-foreground">
      <svg viewBox="0 0 20 20" fill="none" strokeWidth="3" aria-hidden className="size-4 -rotate-90">
        <circle cx="10" cy="10" r="8" stroke="var(--border)" />
        <circle cx="10" cy="10" r="8" stroke="var(--primary)" pathLength="3" strokeDasharray={`${step} 3`} />
      </svg>
      <span>
        <span className="text-primary">Step {step} of 3</span>
        <span className="sr-only">:</span> <span className="ml-1">{children}</span>
      </span>
    </p>
  );
}
