"use client";

import { EXAMPLES, type Example } from "@/lib/examples";
import { cn } from "@/lib/utils";
import { Starfield } from "./starfield";

// The same picture as the Universe screen, before there is any data in it: you in the
// centre, real people from the kit on your orbits. On small screens it's a plain list.
const C = 300; // centre of the 600×600 drawing
const ORBITS = [118, 196, 274];
/** Where each example sits: orbit index and angle in degrees (0 = right, clockwise). */
const SPOTS = [
  { orbit: 1, angle: -118 },
  { orbit: 1, angle: 8 },
  { orbit: 1, angle: 128 },
];
/** Small unlabelled planets in the lens colours, drifting slowly. */
const PLANETS = [
  { orbit: 0, angle: 215, color: "var(--lens-been)", period: 90 },
  { orbit: 1, angle: 70, color: "var(--lens-other)", period: 150 },
  { orbit: 2, angle: 310, color: "var(--lens-unusual)", period: 220 },
  { orbit: 2, angle: 165, color: "var(--wildcard)", period: 220 },
];

const at = (orbit: number, angle: number) => ({
  x: +(C + ORBITS[orbit] * Math.cos((angle * Math.PI) / 180)).toFixed(1),
  y: +(C + ORBITS[orbit] * Math.sin((angle * Math.PI) / 180)).toFixed(1),
});

export function ExampleOrbit(props: { selectedId: string | null; onPick: (ex: Example) => void }) {
  return (
    <div
      role="group"
      aria-labelledby="examples-label"
      className="relative mx-auto grid w-full content-start gap-3 lg:block lg:aspect-square lg:max-w-[min(37.5rem,calc(100dvh-7rem))]"
    >
      <Starfield className="hidden [mask-image:radial-gradient(closest-side,black_70%,transparent)] lg:block" />
      <svg viewBox="0 0 600 600" fill="none" aria-hidden className="absolute inset-0 hidden size-full overflow-visible lg:block">
        <circle cx={C} cy={C} r={ORBITS[0]} fill="var(--primary)" fillOpacity="0.06" />
        {ORBITS.map((r, i) => (
          <circle key={r} cx={C} cy={C} r={r} stroke="var(--foreground)" strokeOpacity={0.2 - i * 0.045} />
        ))}
        {EXAMPLES.map((ex, i) => {
          const p = at(SPOTS[i].orbit, SPOTS[i].angle);
          const on = props.selectedId === ex.personaId;
          return (
            <line
              key={ex.personaId}
              x1={C}
              y1={C}
              x2={p.x}
              y2={p.y}
              stroke={on ? "var(--primary)" : "var(--foreground)"}
              strokeOpacity={on ? 1 : 0.22}
              strokeWidth={on ? 2 : 1}
              strokeDasharray={on ? undefined : "3 6"}
              className="transition-[stroke,stroke-opacity] duration-300"
            />
          );
        })}
        {PLANETS.map((p) => {
          const pos = at(p.orbit, p.angle);
          return (
            <g key={p.color} className="animate-orbit" style={{ "--period": `${p.period}s` } as React.CSSProperties}>
              <circle cx={pos.x} cy={pos.y} r="11" fill={p.color} opacity="0.18" />
              <circle cx={pos.x} cy={pos.y} r="5" fill={p.color} />
            </g>
          );
        })}
        <circle cx={C} cy={C} r="13" fill="var(--primary)" />
        <text x={C} y={C + 36} textAnchor="middle" fill="var(--foreground)" className="font-sans text-[15px] font-medium">
          You
        </text>
      </svg>

      <p id="examples-label" className="type-caption text-muted-foreground lg:absolute lg:top-0 lg:right-0">
        Or start as one of these people
      </p>

      {EXAMPLES.map((ex, i) => {
        const [name, about] = ex.label.split(" · ");
        const p = at(SPOTS[i].orbit, SPOTS[i].angle);
        return (
          <button
            key={ex.personaId}
            type="button"
            aria-pressed={props.selectedId === ex.personaId}
            onClick={() => props.onPick(ex)}
            style={{ "--x": `${p.x / 6}%`, "--y": `${p.y / 6}%` } as React.CSSProperties}
            className={cn(
              "surface px-4 py-2.5 text-left",
              "lg:absolute lg:top-(--y) lg:left-(--x) lg:w-max lg:-translate-x-1/2 lg:-translate-y-1/2",
            )}
          >
            <span className="type-card block">{name}</span>
            <span className="type-caption block text-muted-foreground first-letter:uppercase">{about}</span>
          </button>
        );
      })}
    </div>
  );
}
