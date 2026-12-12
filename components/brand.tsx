// The mark: your network is an orbit, you are the light in the middle, and the person you're
// missing fills the gap. It's tilted like the galaxy behind it. Three versions of one drawing:
// this one for the interface, a bolder one for 16 px (app/icon.svg, app/favicon.ico), and
// a finer one with a second orbit for large sizes (docs/logo).
import { useId } from "react";
import { cn } from "@/lib/utils";

export function LogoMark({ className }: { className?: string }) {
  const id = useId();
  const glow = `${id}-glow`;
  const orbit = `${id}-orbit`;
  return (
    <svg viewBox="0 0 64 64" fill="none" aria-hidden className={cn("size-7 shrink-0", className)}>
      <defs>
        <radialGradient id={glow} gradientUnits="userSpaceOnUse" cx="32" cy="32" r="17">
          <stop offset="0.2" stopColor="var(--primary)" stopOpacity="0.75" />
          <stop offset="0.55" stopColor="var(--primary)" stopOpacity="0.21" />
          <stop offset="1" stopColor="var(--primary)" stopOpacity="0" />
        </radialGradient>
        {/* Brightest next to the person, dimmer on the far side. */}
        <linearGradient id={orbit} gradientUnits="userSpaceOnUse" x1="44.47" y1="10.5" x2="19.53" y2="53.5">
          <stop stopColor="var(--primary)" />
          <stop offset="1" stopColor="var(--primary)" stopOpacity="0.75" />
        </linearGradient>
      </defs>
      <circle cx="32" cy="32" r="17" fill={`url(#${glow})`} />
      <path d="M55.63 15.46A29 18.5 -30 1 1 32.34 11.85" stroke={`url(#${orbit})`} strokeWidth="4" strokeLinecap="round" />
      <circle cx="32" cy="32" r="6" fill="var(--foreground)" />
      <circle cx="44.47" cy="10.5" r="6.6" fill="var(--wildcard)" />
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
