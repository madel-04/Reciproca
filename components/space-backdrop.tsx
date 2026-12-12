"use client";

import { useEffect, useRef, useState } from "react";
import type { FromGalaxy, ToGalaxy } from "@/lib/galaxy.worker";
import { cn } from "@/lib/utils";
import type { Step } from "./header";

/** The sky behind every screen, and the galaxy the camera moves through (lib/galaxy.worker.ts). */
export function SpaceBackdrop({ step }: { step: Step }) {
  const hostRef = useRef<HTMLDivElement>(null);
  const workerRef = useRef<Worker | null>(null);
  const stepRef = useRef(step);
  const [live, setLive] = useState(false);

  // Started once and kept for the whole visit, so moving between screens costs nothing extra.
  useEffect(() => {
    const host = hostRef.current;
    // Without this the still picture stays, which is fine.
    if (!host || !("transferControlToOffscreen" in HTMLCanvasElement.prototype)) return;
    // A canvas can only be handed to a worker once, so each start gets its own.
    const canvas = document.createElement("canvas");
    canvas.className = "size-full";
    host.append(canvas);
    const worker = new Worker(new URL("../lib/galaxy.worker.ts", import.meta.url), { type: "module" });
    workerRef.current = worker;
    const send = (message: ToGalaxy, transfer: Transferable[] = []) => worker.postMessage(message, transfer);
    const size = () => ({ width: innerWidth, height: innerHeight, dpr: devicePixelRatio });

    worker.onmessage = ({ data }: MessageEvent<FromGalaxy>) => setLive(data.live);
    const offscreen = canvas.transferControlToOffscreen();
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    send({ type: "start", canvas: offscreen, origin: location.origin, still, shot: stepRef.current, ...size() }, [offscreen]);

    const onResize = () => send({ type: "resize", ...size() });
    addEventListener("resize", onResize);
    return () => {
      removeEventListener("resize", onResize);
      worker.terminate();
      workerRef.current = null;
      canvas.remove();
      setLive(false);
    };
  }, []);

  useEffect(() => {
    stepRef.current = step;
    workerRef.current?.postMessage({ type: "shot", shot: step } satisfies ToGalaxy);
  }, [step]);

  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/space/sky.webp" alt="" className="absolute inset-0 size-full object-cover" />

      {/* invisible: once it has faded the browser stops compositing it */}
      <div
        className={cn(
          "absolute inset-0 transition-[opacity,visibility] duration-900 ease-(--ease-camera)",
          step === "universe" && "invisible opacity-0",
        )}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/space/galaxy.webp"
          alt=""
          className={cn(
            "absolute inset-0 size-full origin-[75%_45%] object-cover object-[78%_50%] transition-[opacity,scale] duration-1000",
            step !== "goal" && "scale-[1.7]",
            live && "opacity-0",
          )}
        />
        <div ref={hostRef} className={cn("absolute inset-0 transition-opacity duration-1000", !live && "opacity-0")} />
      </div>

      {/* Shade on the side the text is on. On a phone the text is on every side. */}
      <div className={cn("absolute inset-0 bg-background/55 transition-opacity duration-1000 lg:hidden", step === "universe" && "opacity-0")} />
      <div
        className={cn(
          "absolute inset-0 bg-[linear-gradient(90deg,var(--background)_4%,color-mix(in_srgb,var(--background)_62%,transparent)_38%,transparent_60%)] transition-opacity duration-1000",
          step === "universe" && "opacity-0",
        )}
      />
      <div
        className={cn(
          "absolute inset-0 bg-[linear-gradient(90deg,var(--background)_20%,color-mix(in_srgb,var(--background)_55%,transparent)_62%,transparent_95%)] opacity-0 transition-opacity duration-1000",
          step === "gaps" && "opacity-70",
        )}
      />
    </div>
  );
}
