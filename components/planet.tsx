"use client";

import { useEffect, useRef } from "react";
import { PLANET_SCALE, planetSprite } from "@/lib/planet";
import { cn } from "@/lib/utils";

/** `size` is the diameter of the globe in pixels. */
export function Planet(props: { id: string; color: string; size: number; ringed?: boolean; className?: string }) {
  const { id, color, size, ringed } = props;
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const ctx = ref.current?.getContext("2d");
    if (!ctx) return;
    const { width } = ctx.canvas;
    ctx.clearRect(0, 0, width, width);
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(planetSprite(id, color, ringed), 0, 0, width, width);
  }, [id, color, size, ringed]);

  // The sprite leaves room for rings, so it's drawn larger than the box it takes up.
  const full = (size / 2) * PLANET_SCALE;
  return (
    <span aria-hidden className={cn("relative block shrink-0", props.className)} style={{ width: size, height: size }}>
      <canvas
        ref={ref}
        width={Math.round(full * 2)}
        height={Math.round(full * 2)}
        className="absolute top-1/2 left-1/2 max-w-none -translate-1/2"
        style={{ width: full, height: full }}
      />
    </span>
  );
}
