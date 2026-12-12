// Faint stars behind the two orbit drawings (Goal and Universe). Positions come from a
// seeded generator so the server and the browser draw the same sky.
import { cn } from "@/lib/utils";

function seeded(seed: number) {
  let s = seed;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

const rand = seeded(30);
const STARS = Array.from({ length: 70 }, () => ({
  x: (rand() * 100).toFixed(2),
  y: (rand() * 100).toFixed(2),
  r: (0.4 + rand() ** 3 * 1.1).toFixed(2),
  o: (0.12 + rand() * 0.4).toFixed(2),
}));

export function Starfield({ className }: { className?: string }) {
  return (
    <svg aria-hidden className={cn("pointer-events-none absolute inset-0 size-full", className)}>
      {STARS.map((s, i) => (
        <circle key={i} cx={`${s.x}%`} cy={`${s.y}%`} r={s.r} opacity={s.o} fill="var(--foreground)" />
      ))}
    </svg>
  );
}
