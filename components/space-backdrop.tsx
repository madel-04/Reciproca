"use client";

import { useEffect, useRef, useState } from "react";
import { createBlackHole, type BlackHole } from "@/lib/black-hole";
import { cn } from "@/lib/utils";
import type { Step } from "./header";

/**
 * One shot across the whole app. Goal looks at the black hole from afar, Gaps moves in
 * close to it, and Universe goes through it and out to open sky.
 */
export function SpaceBackdrop({ step }: { step: Step }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [live, setLive] = useState(false);
  const visible = step !== "universe";

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !visible) return;
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let hole: BlackHole | null = null;
    let raf = 0;
    let resizing = 0;
    let last = 0;
    let drawn = false;

    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      // 30 fps is plenty for slow gas, and leaves the GPU to the rest of the page.
      if (!hole || (drawn && (still || now - last < 30))) return;
      last = now;
      const ok = hole.frame(now / 1000);
      if (ok !== drawn) setLive(ok);
      drawn = ok;
    };
    const resize = () => {
      drawn = false;
      hole?.resize(innerWidth, innerHeight, devicePixelRatio);
    };
    const onResize = () => {
      clearTimeout(resizing);
      setLive(false); // back to the still picture while the new size is traced
      resizing = window.setTimeout(resize, 200);
    };
    // Let the page paint first.
    raf = requestAnimationFrame(() => {
      setLive(false);
      hole = createBlackHole(canvas);
      if (!hole) return;
      resize();
      raf = requestAnimationFrame(tick);
    });
    addEventListener("resize", onResize);
    return () => {
      removeEventListener("resize", onResize);
      clearTimeout(resizing);
      cancelAnimationFrame(raf);
      hole?.dispose(); // the canvas keeps its last frame for the way out
    };
  }, [visible]);

  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/space/sky.webp" alt="" className="absolute inset-0 size-full object-cover" />

      <div
        className={cn(
          "absolute inset-0 origin-[75%_42%] transition-[transform,opacity,visibility] ease-(--ease-camera) will-change-transform",
          step === "universe" ? "duration-900" : "duration-[1600ms]",
          step === "gaps" && "translate-x-[14%] translate-y-[12%] scale-[1.9]",
          // invisible: once it has faded the browser stops compositing it
          step === "universe" && "invisible scale-[2.6] opacity-0",
        )}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/space/black-hole.webp" alt="" className="absolute inset-0 size-full object-cover object-[78%_50%]" />
        <canvas ref={canvasRef} className={cn("absolute inset-0 size-full transition-opacity duration-1000", !live && "opacity-0")} />
      </div>

      {/* Shade on the side the text is on. On a phone the text is on every side. */}
      <div className={cn("absolute inset-0 bg-background/55 transition-opacity duration-1000 lg:hidden", step === "universe" && "opacity-0")} />
      <div
        className={cn(
          "absolute inset-0 bg-[linear-gradient(90deg,var(--background)_8%,color-mix(in_srgb,var(--background)_72%,transparent)_38%,transparent_68%)] transition-opacity duration-1000",
          step === "universe" && "opacity-0",
        )}
      />
      <div
        className={cn(
          "absolute inset-0 bg-[linear-gradient(90deg,var(--background)_40%,color-mix(in_srgb,var(--background)_60%,transparent)_62%,transparent_92%)] opacity-0 transition-opacity duration-1000",
          step === "gaps" && "opacity-100",
        )}
      />
      <div
        className={cn(
          "absolute inset-x-0 bottom-0 h-1/4 bg-linear-to-t from-background to-transparent transition-opacity duration-1000",
          step !== "goal" && "opacity-0",
        )}
      />
    </div>
  );
}
