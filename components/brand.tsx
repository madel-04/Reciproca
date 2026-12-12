// The mark: your network is a ring with a gap in it, and the person you're missing is the
// dot that fills it. app/icon.svg and app/favicon.ico are the same drawing.
import { cn } from "@/lib/utils";

export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" fill="none" aria-hidden className={cn("size-6 shrink-0", className)}>
      <path d="M27.34 13.57A11.6 11.6 0 1 1 18.43 4.66" stroke="var(--primary)" strokeWidth="3.2" strokeLinecap="round" />
      <circle cx="16" cy="16" r="3.9" fill="var(--foreground)" />
      <circle cx="24.9" cy="7.1" r="3.5" fill="var(--wildcard)" />
    </svg>
  );
}

/** `compact` drops the name on phones, where the header also has to fit the demo marker. */
export function Wordmark({ compact }: { compact?: boolean }) {
  return (
    <span className="flex items-center gap-2.5">
      <LogoMark />
      <span className={cn("text-[1.0625rem] leading-none font-semibold tracking-[-0.03em] whitespace-nowrap", compact && "max-sm:hidden")}>
        Talent Universe
      </span>
    </span>
  );
}
