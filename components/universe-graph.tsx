"use client";

// Rendered client-only (see universe-screen.tsx: dynamic import with ssr:false).
import { useEffect, useMemo, useRef, useState } from "react";
import ForceGraph2D, { type ForceGraphMethods, type LinkObject, type NodeObject } from "react-force-graph-2d";
import { LENSES, WILDCARD_COLOR, type Contact, type Match } from "@/lib/types";

type GNode = {
  id: string;
  name: string;
  kind: "me" | "contact" | "match";
  color: string;
  r: number;
  fx: number;
  fy: number;
  matchId?: string;
};
type GLink = { source: string; target: string; color: string; width: number; dashed: boolean; matchId?: string };

const LENS_COLOR = Object.fromEntries(LENSES.map((l) => [l.id, l.color])) as Record<string, string>;
const colorOf = (m: Match) => (m.lens === "wildcard" ? WILDCARD_COLOR : LENS_COLOR[m.lens]);
const INNER = 110;
const OUTER = 240;
const CONTACT_COLOR = "#7C83A3";

function ring(i: number, n: number, radius: number, offset = -Math.PI / 2) {
  const a = offset + (2 * Math.PI * i) / Math.max(n, 1);
  return { fx: Math.cos(a) * radius, fy: Math.sin(a) * radius };
}

function hexA(hex: string, alpha: number) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`;
}

export default function UniverseGraph(props: {
  meName: string;
  contacts: Contact[];
  matches: Match[]; // includes wildcard last
  highlight: string | null;
  onSelect: (matchId: string) => void;
}) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const fgRef = useRef<ForceGraphMethods<NodeObject<GNode>, LinkObject<GNode, GLink>> | undefined>(undefined);
  const [size, setSize] = useState({ w: 600, h: 520 });

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setSize({ w: e.contentRect.width, h: e.contentRect.height }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const data = useMemo(() => {
    const nodes: GNode[] = [{ id: "me", name: props.meName, kind: "me", color: "#8B7CF6", r: 11, fx: 0, fy: 0 }];
    const links: GLink[] = [];
    const contactIds = new Set(props.contacts.map((c) => c.id));

    props.contacts.forEach((c, i) => {
      nodes.push({ id: c.id, name: c.name, kind: "contact", color: CONTACT_COLOR, r: 5, ...ring(i, props.contacts.length, INNER) });
      const strong = c.cercania !== "Débil" || c.confianza === "Sí";
      links.push({ source: "me", target: c.id, color: hexA("#ECEEF5", strong ? 0.35 : 0.14), width: strong ? 1.5 : 0.8, dashed: false });
    });

    // Offset the outer ring so matches sit between contacts rather than on top of them.
    props.matches.forEach((m, i) => {
      const color = colorOf(m);
      nodes.push({
        id: `m:${m.id}`,
        name: m.name,
        kind: "match",
        color,
        r: m.lens === "wildcard" ? 9 : 7.5,
        matchId: m.id,
        ...ring(i, props.matches.length, OUTER, -Math.PI / 2 + Math.PI / props.matches.length),
      });
      const hops = m.warmPath?.hops ?? [];
      if (hops.length === 3 && contactIds.has(hops[1].id)) {
        links.push({ source: hops[1].id, target: `m:${m.id}`, color: hexA(color, 0.7), width: 1.6, dashed: false, matchId: m.id });
      } else if (hops.length === 2) {
        links.push({ source: "me", target: `m:${m.id}`, color: hexA(color, 0.7), width: 1.6, dashed: false, matchId: m.id });
      } else {
        links.push({ source: "me", target: `m:${m.id}`, color: hexA(color, 0.25), width: 1, dashed: true, matchId: m.id });
      }
    });
    return { nodes, links };
  }, [props.meName, props.contacts, props.matches]);

  useEffect(() => {
    const t = setTimeout(() => fgRef.current?.zoomToFit(500, 60), 120);
    return () => clearTimeout(t);
  }, [data, size.w, size.h]);

  const hl = props.highlight;
  const hlContact = hl ? props.matches.find((m) => m.id === hl)?.warmPath?.hops[1]?.id : undefined;

  return (
    <div ref={wrapRef} className="relative h-full min-h-[420px] w-full overflow-hidden rounded-2xl border border-border bg-[#0C0F1D]">
      <ForceGraph2D<GNode, GLink>
        ref={fgRef}
        width={size.w}
        height={size.h}
        graphData={data}
        backgroundColor="rgba(0,0,0,0)"
        cooldownTicks={30}
        enableNodeDrag={false}
        linkColor={(l) => (hl && l.matchId && l.matchId !== hl ? hexA("#ECEEF5", 0.05) : l.color)}
        linkWidth={(l) => (hl && l.matchId === hl ? l.width * 2 : l.width)}
        linkLineDash={(l) => (l.dashed ? [4, 4] : null)}
        onNodeClick={(n) => n.matchId && props.onSelect(n.matchId)}
        nodeLabel={() => ""}
        nodePointerAreaPaint={(n, color, ctx) => {
          ctx.fillStyle = color;
          ctx.beginPath();
          ctx.arc(n.x ?? 0, n.y ?? 0, n.r + 4, 0, 2 * Math.PI);
          ctx.fill();
        }}
        nodeCanvasObject={(n, ctx, scale) => {
          const x = n.x ?? 0;
          const y = n.y ?? 0;
          const dim = hl && n.kind === "match" && n.matchId !== hl;
          const focus = (hl && n.matchId === hl) || (hlContact && n.id === hlContact);

          if (n.kind !== "contact") {
            const g = ctx.createRadialGradient(x, y, n.r * 0.5, x, y, n.r * (focus ? 3.6 : 2.6));
            g.addColorStop(0, hexA(n.color, dim ? 0.08 : 0.45));
            g.addColorStop(1, hexA(n.color, 0));
            ctx.fillStyle = g;
            ctx.beginPath();
            ctx.arc(x, y, n.r * (focus ? 3.6 : 2.6), 0, 2 * Math.PI);
            ctx.fill();
          }
          ctx.beginPath();
          ctx.arc(x, y, n.r, 0, 2 * Math.PI);
          ctx.fillStyle = dim ? hexA(n.color, 0.35) : n.color;
          ctx.fill();
          if (focus) {
            ctx.lineWidth = 2 / scale;
            ctx.strokeStyle = "#ECEEF5";
            ctx.stroke();
          }

          const fontSize = (n.kind === "me" ? 13 : n.kind === "match" ? 11.5 : 10) / Math.min(scale, 1.6);
          ctx.font = `${n.kind === "contact" ? 400 : 600} ${fontSize}px var(--font-inter), Inter, sans-serif`;
          ctx.textAlign = "center";
          ctx.textBaseline = "top";
          ctx.fillStyle = dim ? "rgba(236,238,245,0.35)" : n.kind === "contact" ? "rgba(236,238,245,0.6)" : "#ECEEF5";
          ctx.fillText(n.kind === "me" ? "You" : n.name, x, y + n.r + 3);
        }}
      />
      <Legend />
    </div>
  );
}

function Legend() {
  return (
    <div className="pointer-events-none absolute bottom-3 left-3 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-muted-foreground">
      <span className="flex items-center gap-1.5">
        <span className="size-2 rounded-full" style={{ background: CONTACT_COLOR }} /> Your contacts
      </span>
      {LENSES.map((l) => (
        <span key={l.id} className="flex items-center gap-1.5">
          <span className="size-2 rounded-full" style={{ background: l.color }} /> {l.label}
        </span>
      ))}
      <span className="flex items-center gap-1.5">
        <span className="size-2 rounded-full" style={{ background: WILDCARD_COLOR }} /> Wildcard
      </span>
    </div>
  );
}
