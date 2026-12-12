"use client";

// Rendered client-only (see universe-screen.tsx: dynamic import with ssr:false).
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import ForceGraph2D, { type ForceGraphMethods, type LinkObject, type NodeObject } from "react-force-graph-2d";
import {
  CONTACT_RADIUS,
  GUIDE_PERCENTS,
  MATCH_RADIUS_MAX,
  MATCH_RADIUS_MIN,
  ZONE_PERCENTS,
  ZONES_END,
  closeness,
  fitView,
  matchPercent,
  matchRadius,
  matchScale,
  placeCard,
  placeLabels,
  planetBox,
  polar,
  touch,
  type Box,
  type Label,
  type Scale,
  type Side,
  type View,
} from "@/lib/graph-layout";
import { SLIDE_MS, flightAt, flightsEnd, planFlights, scaleAt, slideScale, type Flight, type ScaleSlide } from "@/lib/graph-motion";
import { PLANET_SCALE, planetSprite } from "@/lib/planet";
import { CONTACT_COLOR, LENSES, WILDCARD_COLOR, type Contact, type Match } from "@/lib/types";
import { useT } from "./i18n";

type GNode = {
  id: string;
  name: string;
  kind: "me" | "contact" | "match";
  color: string;
  group: string; // who they fly in with: your contacts, or their lens
  r: number; // screen pixels, whatever the zoom. For a match: the nearer, the larger
  light: number; // 1 for a fully lit planet; the farther a match, the dimmer
  home: { x: number; y: number }; // their place on the graph
  fx: number; // where they are this frame, on their way there (lib/graph-motion.ts)
  fy: number;
  ringed?: boolean;
  top?: boolean; // one of the strongest matches: it glows
  matchId?: string;
  pct?: string | null; // "82%" for matches with a score
};
type GLink = {
  // The nodes themselves: with ids, links would vanish for a frame each time the data changes.
  source: GNode;
  target: GNode;
  color: string;
  alpha: number;
  width: number;
  dashed: boolean;
  matchId?: string;
};

const LENS_COLOR = Object.fromEntries(LENSES.map((l) => [l.id, l.color])) as Record<string, string>;
const colorOf = (m: Match) => (m.lens === "wildcard" ? WILDCARD_COLOR : LENS_COLOR[m.lens]);
const SPACE = "#03060C"; // --background in app/globals.css
/** Edge of the lit "Your network" disc, between your contacts and the nearest match. */
const NETWORK_RADIUS = 140;
/** A match's planet, from the farthest to the nearest: its radius in pixels and how lit it is. */
const FAR = { r: 10, light: 0.5 };
const NEAR = { r: 21, light: 1 };
/** A wildcard with no score is off the scale, so its size and light say nothing about distance. */
const UNSCORED = { r: 14, light: 0.9 };
/** How far a top match glows, in planet radii. */
const GLOW = 2.5;
const WILDCARD_ANGLE = -Math.PI / 6;
/** Room kept around the outermost nodes, in screen pixels: their labels usually go below. */
const PAD = { x: 64, top: 30, bottom: 64 };
/** No label goes closer than this to the edge. */
const EDGE = 4;
/** Narrower than this there is no room next to a planet, so the card is a sheet at the bottom. */
const SHEET_BELOW = 800;
/** What the sheet leaves free at least, for the planet it is about. */
const ABOVE_SHEET = 76;

function hexA(hex: string, alpha: number) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`;
}

/** A node that starts at the centre and flies to the given place. */
const fliesTo = ({ fx, fy }: { fx: number; fy: number }) => ({ home: { x: fx, y: fy }, fx: 0, fy: 0 });

export default function UniverseGraph(props: {
  meName: string;
  contacts: Contact[];
  matches: Match[]; // includes the wildcards last, when they are switched on
  top: Set<string>; // the strongest of them (lib/visible-matches.ts)
  highlight: string | null; // pointed at in the list
  view: View; // what lies over the graph
  open: string | null; // whose card is open
  card: React.ReactNode;
  onSelect: (matchId: string | null) => void; // null: clicked empty space
}) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const fgRef = useRef<ForceGraphMethods<NodeObject<GNode>, LinkObject<GNode, GLink>> | undefined>(undefined);
  const [size, setSize] = useState({ w: 600, h: 520 });
  // Canvas can't read CSS variables, so the resolved font family is looked up once.
  const [font, setFont] = useState("sans-serif");
  const t = useT();
  /** What the canvas writes itself, in the page's language. */
  const words = { you: t.universe.you, wildcard: t.match.wildcard };

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => {
      setSize({ w: e.contentRect.width, h: e.contentRect.height });
      setFont(getComputedStyle(el).fontFamily);
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // On a phone, or a projector at 125% zoom, the orbits are closer together, so the planets are smaller too.
  const compact = size.w < 480;
  const sheet = size.w < SHEET_BELOW;
  const planet = compact ? 0.7 : size.h < 400 ? 0.8 : 1;
  const data = useMemo(() => {
    const me: GNode = { id: "me", name: props.meName, kind: "me", group: "me", color: "#7FD4FF", r: 10 * planet, light: 1, ...fliesTo({ fx: 0, fy: 0 }) };
    const nodes: GNode[] = [me];
    const links: GLink[] = [];
    const contacts = new Map<string, GNode>();

    props.contacts.forEach((c, i) => {
      const node: GNode = { id: c.id, name: c.name, kind: "contact", group: "contact", color: CONTACT_COLOR, r: 7 * planet, light: 1, ...fliesTo(polar(i, props.contacts.length, CONTACT_RADIUS)) };
      nodes.push(node);
      contacts.set(c.id, node);
      const strong = c.cercania !== "Débil" || c.confianza === "Sí";
      links.push({ source: me, target: node, color: "#F4F8FF", alpha: strong ? 0.5 : 0.28, width: strong ? 1.5 : 0.8, dashed: false });
    });

    // Distance from "You" encodes the match %: the strongest on screen is the closest and the
    // weakest the farthest (lib/graph-layout.ts). Size and light say the same thing again, and
    // nothing else. Live Nova wildcards sit by their Nova fit like everyone else; mock ones,
    // with no fit, outside the zones. Wildcards come last: one
    // goes to the upper right and several spread around the right side, where there is
    // width to spare. Without any, the first match starts half a step from the top.
    const orbits = matchScale(props.matches.map((m) => m.score));
    const n = props.matches.length;
    const step = (2 * Math.PI) / Math.max(n, 1);
    const wild = props.matches.filter((m) => m.lens === "wildcard").length;
    const lastWild = wild === 1 || wild === n ? WILDCARD_ANGLE : ((wild - 1) / 2) * step;
    const offset = wild ? lastWild + step : -Math.PI / 2 + step / 2;
    props.matches.forEach((m, i) => {
      const color = colorOf(m);
      const pct = matchPercent(m.score);
      const radius = matchRadius(m.score, orbits);
      const near = closeness(radius);
      const look = pct ? { r: FAR.r + (NEAR.r - FAR.r) * near, light: FAR.light + (NEAR.light - FAR.light) * near } : UNSCORED;
      const node: GNode = {
        id: `m:${m.id}`,
        name: m.name,
        kind: "match",
        group: m.lens,
        color,
        r: look.r * planet,
        light: look.light,
        top: props.top.has(m.id),
        ringed: m.lens === "wildcard",
        matchId: m.id,
        pct,
        ...fliesTo(polar(i, n, radius, offset)),
      };
      nodes.push(node);
      const hops = m.warmPath?.hops ?? [];
      const via = hops.length === 3 ? contacts.get(hops[1].id) : undefined;
      if (via) {
        links.push({ source: via, target: node, color, alpha: 0.85, width: 1.8, dashed: false, matchId: m.id });
      } else if (hops.length === 2) {
        links.push({ source: me, target: node, color, alpha: 0.85, width: 1.8, dashed: false, matchId: m.id });
      } else if (m.source !== "nova") {
        links.push({ source: me, target: node, color: "#F4F8FF", alpha: 0.24, width: 1, dashed: true, matchId: m.id });
      }
      // Nova people get no line at all: nobody in your network leads to them (#46).
    });
    const onPath = new Set(links.filter((l) => l.matchId).map((l) => l.source.id));
    return { nodes, links, onPath, orbits };
  }, [props.meName, props.contacts, props.matches, props.top, planet]);

  /** How far the camera moved down to keep the open person above the sheet, to undo it later. */
  const lowered = useRef(0);
  const { area, overlays, card: cardArea } = props.view;

  useEffect(() => {
    // Everyone fits between the overlays, with their labels.
    const side = compact ? 40 : PAD.x;
    const people = data.nodes
      .filter((n) => n.kind === "match")
      .map((n) => ({ ...n.home, room: { l: side, r: side, t: PAD.top, b: PAD.bottom } }));
    const widest = (area.r - area.l) / 2 - side;
    const tallest = (area.b - area.t - PAD.top - PAD.bottom) / 2;
    const { k, x, y } = fitView(people, { area, overlays }, Math.max(0.2, Math.min(widest, tallest) / MATCH_RADIUS_MIN));
    const fit = (ms: number) => {
      lowered.current = 0;
      fgRef.current?.centerAt((size.w / 2 - x) / k, (size.h / 2 - y) / k, ms);
      fgRef.current?.zoom(k, ms);
    };
    // Alone at the start, be in place at once: otherwise the library opens on its own close-up of "You".
    if (data.nodes.length === 1) return fit(0);
    const t = setTimeout(() => fit(400), 60);
    return () => clearTimeout(t);
  }, [data, size.w, size.h, compact, area, overlays]);

  const motion = useRef<{ data: typeof data | null; flights: Map<string, Flight>; orbits: ScaleSlide | null; end: number; still: boolean }>({
    data: null,
    flights: new Map(),
    orbits: null,
    end: 0,
    still: false,
  });
  /** How far along someone is this frame. "You" never move. */
  const progress = (id: string) => {
    const { flights, still } = motion.current;
    const flight = flights.get(id);
    return flight ? flightAt(flight, still ? Infinity : performance.now()) : { x: 0, y: 0, out: 1, landed: 1 };
  };
  /** The scale this frame: the rings and zones slide together with the people. */
  const orbitsNow = () => {
    const { orbits, still } = motion.current;
    return orbits ? scaleAt(orbits, still ? Infinity : performance.now()) : data.orbits;
  };
  /** Puts everyone where they are this frame, and keeps the graph drawing until they have all landed. */
  const moveEveryone = () => {
    const now = performance.now();
    const m = motion.current;
    if (m.data !== data) {
      m.data = data;
      m.still = matchMedia("(prefers-reduced-motion: reduce)").matches;
      m.flights = planFlights(m.flights, data.nodes.filter((n) => n.kind !== "me"), now);
      m.orbits = slideScale(m.orbits, data.orbits, now);
      m.end = m.still ? 0 : Math.max(flightsEnd(m.flights), m.orbits.moved + SLIDE_MS);
    }
    for (const n of data.nodes as NodeObject<GNode>[]) {
      const { x, y } = progress(n.id);
      Object.assign(n, { x, y, fx: x, fy: y });
    }
    // The library stops drawing shortly after its layout engine does, so don't let it stop yet.
    if (now < m.end) fgRef.current?.d3ReheatSimulation();
  };

  const cardRef = useRef<HTMLDivElement>(null);
  const cardSide = useRef<{ id: string; side: Side } | null>(null);
  const openNode: NodeObject<GNode> | undefined = props.open ? data.nodes.find((n) => n.matchId === props.open) : undefined;
  /** Keeps the open card next to its planet, wherever the camera goes. */
  const moveCard = () => {
    const el = cardRef.current;
    if (!el || !openNode || !fgRef.current) return;
    if (sheet) {
      el.style.translate = "none"; // its place is in its classes
      return;
    }
    const at = fgRef.current.graph2ScreenCoords(openNode.x ?? openNode.home.x, openNode.y ?? openNode.home.y);
    const before = cardSide.current?.id === openNode.id ? cardSide.current.side : undefined;
    // Nor over "You" and the middle of the way there, where the % is, if another side has room.
    const you = fgRef.current.graph2ScreenCoords(0, 0);
    const middle = { x: (you.x + at.x) / 2, y: (you.y + at.y) / 2, r: 28 };
    const distance = [planetBox({ ...you, r: 10 }), planetBox(middle)];
    const { x, y, side } = placeCard({ ...at, r: openNode.r }, { w: el.offsetWidth, h: el.offsetHeight }, cardArea, overlays, before, distance);
    cardSide.current = { id: openNode.id, side };
    el.style.translate = `${Math.round(x)}px ${Math.round(y)}px`;
  };
  // The graph only draws when something moves, so a card that has just opened is placed here.
  useLayoutEffect(() => {
    if (!openNode) cardSide.current = null;
    moveCard();
  });

  // On a phone the sheet covers the lower half, so bring whoever it is about into what's left.
  useEffect(() => {
    const fg = fgRef.current;
    const el = cardRef.current;
    if (!fg) return;
    const centre = fg.centerAt();
    const k = fg.zoom();
    let lower = 0;
    if (openNode && sheet && el) {
      const y = size.h / 2 + (openNode.home.y - (centre.y - lowered.current)) * k;
      const free = { t: cardArea.t + PAD.top, b: size.h - el.offsetHeight - PAD.bottom };
      if (y < free.t || y > free.b) lower = (y - (free.t + free.b) / 2) / k;
    }
    if (lower === lowered.current) return;
    fg.centerAt(centre.x, centre.y - lowered.current + lower, 300);
    lowered.current = lower;
  }, [openNode, sheet, size.h, cardArea.t]);

  /** How far from a planet a click still counts: a finger is less precise. */
  const reach = compact ? 12 : 6;
  /**
   * Whose planet was clicked. The library checks clicks against a picture it repaints every
   * 0.8 s at most, so one right after the camera moves would miss.
   */
  const personAt = (e: MouseEvent): string | null => {
    const fg = fgRef.current;
    const box = wrapRef.current?.getBoundingClientRect();
    if (!fg || !box) return null;
    let nearest: { id: string; away: number } | null = null;
    for (const n of data.nodes as NodeObject<GNode>[]) {
      if (!n.matchId || progress(n.id).out === 0) continue;
      const at = fg.graph2ScreenCoords(n.x ?? 0, n.y ?? 0);
      const away = Math.hypot(at.x - (e.clientX - box.left), at.y - (e.clientY - box.top));
      if (away <= n.r + reach && (!nearest || away < nearest.away)) nearest = { id: n.matchId, away };
    }
    return nearest?.id ?? null;
  };

  /** The labels that have room this frame, by node; filled in before the nodes are drawn. */
  const labelled = useRef(new Map<string, Label>());
  /** Where the % goes on the line to whoever is selected, as a part of the way there. */
  const distanceAt = useRef(0.5);
  const hl = props.highlight ?? props.open;
  const hlNode: NodeObject<GNode> | undefined = hl ? data.nodes.find((n) => n.matchId === hl) : undefined;
  const hlLink = hl ? data.links.find((l) => l.matchId === hl) : undefined;
  const hlContact = hl ? props.matches.find((m) => m.id === hl)?.warmPath?.hops[1]?.id : undefined;

  return (
    <div ref={wrapRef} className="absolute inset-0 overflow-hidden">
      <ForceGraph2D<GNode, GLink>
        ref={fgRef}
        width={size.w}
        height={size.h}
        graphData={data}
        backgroundColor="rgba(0,0,0,0)"
        cooldownTicks={30}
        enableNodeDrag={false}
        linkColor={(l) => {
          const { landed } = progress(l.target.id);
          if (!hl || !l.matchId) return hexA(l.color, l.alpha * landed);
          return hexA("#F4F8FF", (l.matchId === hl ? 0.75 : 0.1) * landed);
        }}
        linkWidth={(l) => (hl && l.matchId === hl ? l.width * 1.6 : l.width)}
        linkLineDash={(l) => (l.dashed ? [4, 4] : null)}
        onBackgroundClick={(e) => props.onSelect(personAt(e))}
        onNodeClick={(n, e) => {
          const id = personAt(e);
          if (id || n.matchId) props.onSelect(id); // your contacts have no card, and don't close one
        }}
        onRenderFramePre={(ctx, scale) => {
          moveEveryone();
          // Labels are placed for where everyone will land, so they don't switch sides on the way.
          const onScreen = data.nodes.map((n) => {
            const { weight, px } = labelStyle(n.kind);
            ctx.font = `${weight} ${px}px ${font}`;
            return {
              id: n.id,
              x: n.home.x * scale,
              y: n.home.y * scale,
              r: n.r,
              w: ctx.measureText(labelText(n, words.you)).width + 6,
              h: n.kind === "match" ? MATCH_LABEL_HEIGHT : px + 3,
              // You, then the matches from strongest to weakest, then your contacts, with those
              // who lead to a match first. The list and the cards name any match left out.
              rank: n.kind === "me" ? 3 : n.kind === "match" ? 1 + parseInt(n.pct ?? "0", 10) / 100 : data.onPath.has(n.id) ? 0.5 : 0,
            };
          });
          const centre = fgRef.current?.centerAt() ?? { x: 0, y: 0 };
          const left = centre.x * scale - size.w / 2;
          const top = centre.y * scale - size.h / 2;
          const panel = { l: left + area.l + EDGE, r: left + area.r - EDGE, t: top + area.t, b: top + area.b - EDGE };
          const covered = overlays.map((o) => ({ l: left + o.l, r: left + o.r, t: top + o.t, b: top + o.b }));
          labelled.current = placeLabels(onScreen, panel, [hl ? `m:${hl}` : "", hlContact ?? ""], covered);
          const taken = [...[...labelled.current.values()].map((l) => l.box), ...onScreen.map(planetBox)];
          drawGuides(ctx, scale, orbitsNow());
          if (!hlNode?.pct) return;
          // Whoever you reach through a contact has no line from "You" yet, so they get one here.
          // Nova people still get none (#46): for them, only their ring lights up.
          drawDistance(ctx, scale, hlNode, progress(hlNode.id).landed, hlLink?.source.kind === "contact");
          distanceAt.current = distanceSpot(hlNode, scale, taken);
        }}
        onRenderFramePost={(ctx, scale) => {
          if (hlNode?.pct && hlLink) drawDistanceLabel(ctx, scale, font, hlNode, progress(hlNode.id).landed, distanceAt.current);
          moveCard();
        }}
        nodeLabel={() => ""}
        nodePointerAreaPaint={(n, color, ctx, scale) => {
          if (progress(n.id).out === 0) return;
          ctx.fillStyle = color;
          ctx.beginPath();
          ctx.arc(n.x ?? 0, n.y ?? 0, (n.r + reach) / scale, 0, 2 * Math.PI);
          ctx.fill();
        }}
        nodeCanvasObject={(n, ctx, scale) => {
          const x = n.x ?? 0;
          const y = n.y ?? 0;
          const { out, landed } = progress(n.id);
          if (out === 0) return; // still waiting for their turn
          const r = (n.r * out) / scale;
          const dim = hl && n.kind === "match" && n.matchId !== hl;
          const focus = (hl && n.matchId === hl) || (hlContact && n.id === hlContact);

          if (n.kind === "me") {
            // You are the star: everything else is lit from here.
            const g = ctx.createRadialGradient(x, y, 0, x, y, r * 5);
            g.addColorStop(0, "rgba(255,255,255,1)");
            g.addColorStop(0.17, "rgba(226,245,255,0.95)");
            g.addColorStop(0.26, hexA(n.color, 0.5));
            g.addColorStop(0.55, hexA(n.color, 0.14));
            g.addColorStop(1, hexA(n.color, 0));
            ctx.fillStyle = g;
            ctx.beginPath();
            ctx.arc(x, y, r * 5, 0, 2 * Math.PI);
            ctx.fill();
          } else {
            const half = (r * PLANET_SCALE) / 2;
            ctx.save();
            ctx.translate(x, y);
            ctx.globalAlpha = dim ? Math.min(0.5, n.light) : n.light;
            if (n.top) {
              const g = ctx.createRadialGradient(0, 0, r * 0.9, 0, 0, r * GLOW);
              g.addColorStop(0, hexA(n.color, 0.7));
              g.addColorStop(0.35, hexA(n.color, 0.3));
              g.addColorStop(1, hexA(n.color, 0));
              ctx.fillStyle = g;
              ctx.beginPath();
              ctx.arc(0, 0, r * GLOW, 0, 2 * Math.PI);
              ctx.fill();
            }
            if (focus) {
              ctx.beginPath();
              ctx.arc(0, 0, r + 6 / scale, 0, 2 * Math.PI);
              ctx.lineWidth = 1.25 / scale;
              ctx.strokeStyle = "rgba(244,248,255,0.85)";
              ctx.stroke();
            }
            if (n.light < 1) {
              // Dimmer, not see-through: the line to them stops at their edge.
              ctx.save();
              ctx.globalAlpha = 1;
              ctx.fillStyle = SPACE;
              ctx.beginPath();
              ctx.arc(0, 0, r, 0, 2 * Math.PI);
              ctx.fill();
              ctx.restore();
            }
            // Sprites are lit from the left, so turn each one to face the centre.
            ctx.rotate(Math.atan2(y, x));
            ctx.imageSmoothingQuality = "high";
            ctx.drawImage(planetSprite(n.color, n.ringed), -half, -half, half * 2, half * 2);
            ctx.restore();
          }

          const spot = labelled.current.get(n.id);
          if (!spot || landed === 0) return;
          const { side, box } = spot;
          const at = (side === "right" ? box.l + 3 : side === "left" ? box.r - 3 : (box.l + box.r) / 2) + (x - n.home.x) * scale;
          const boxTop = box.t + (y - n.home.y) * scale;
          ctx.save();
          ctx.globalAlpha = landed;
          // Labels keep one size on screen and a dark outline, so links never cut through them.
          const label = (text: string, weight: number, px: number, top: number, color: string) => {
            ctx.font = `${weight} ${px / scale}px ${font}`;
            ctx.lineWidth = 4 / scale;
            ctx.lineJoin = "round";
            ctx.strokeStyle = SPACE;
            ctx.strokeText(text, at / scale, (boxTop + top) / scale);
            ctx.fillStyle = color;
            ctx.fillText(text, at / scale, (boxTop + top) / scale);
          };
          ctx.textAlign = side === "right" ? "left" : side === "left" ? "right" : "center";
          ctx.textBaseline = "top";
          const ink = dim ? "rgba(244,248,255,0.62)" : n.kind === "contact" ? "rgba(244,248,255,0.88)" : "#F4F8FF";
          const { weight, px } = labelStyle(n.kind);
          label(labelText(n, words.you), weight, px, 1, ink);
          if (n.kind === "match") label(n.pct ?? words.wildcard, 600, 13, 18, dim ? hexA(n.color, 0.62) : n.color);
          ctx.restore();
        }}
      />

      {/* No blur behind it: it would slow the camera move. */}
      {props.open && (
        <div
          key={props.open}
          ref={cardRef}
          data-sheet={sheet || undefined}
          className="glass absolute top-0 left-0 z-10 flex w-[22rem] animate-drop flex-col rounded-3xl! shorter:lg:w-[29rem] [--fill:97%] backdrop-filter-none! data-sheet:fixed data-sheet:inset-x-0 data-sheet:top-auto data-sheet:bottom-0 data-sheet:z-40 data-sheet:w-auto data-sheet:rounded-b-none! data-sheet:pb-[env(safe-area-inset-bottom)]"
          style={{ maxHeight: sheet ? size.h - cardArea.t - ABOVE_SHEET : cardArea.b - cardArea.t }}
        >
          {props.card}
        </div>
      )}
    </div>
  );
}

const labelText = (n: GNode, you: string) => (n.kind === "me" ? you : n.name);
const labelStyle = (kind: GNode["kind"]) =>
  kind === "contact" ? { weight: 500, px: 12 } : { weight: 600, px: 14 };
/** Name and percentage, on two lines. */
const MATCH_LABEL_HEIGHT = 33;

/** How bright each zone is, from the inside out: the nearer, the more of your light it gets. */
const ZONE_LIGHT = [0.25, 0.11, 0.04];

const textBox = (x: number, y: number, width: number): Box => ({ l: x - width / 2 - 4, r: x + width / 2 + 4, t: y - 9, b: y + 9 });

/**
 * What makes distance readable: your light over your own network, then a zone for each kind
 * of match, darker the farther out it is, with a ring where one becomes the next. All of it
 * follows the same scale as the people (`orbits`). No words: each person says their own %.
 */
function drawGuides(ctx: CanvasRenderingContext2D, scale: number, orbits: Scale) {
  ctx.save();

  const zones = ZONE_PERCENTS.map((downTo, i) => ({
    from: Math.max(NETWORK_RADIUS, i ? matchRadius(ZONE_PERCENTS[i - 1] / 100, orbits) : 0),
    to: Math.min(ZONES_END, matchRadius(downTo / 100, orbits)),
    light: ZONE_LIGHT[i],
  })).filter((zone) => zone.to > zone.from);
  for (const { from, to, light } of zones) {
    // The last of them fades into the dark instead of ending in a line that means nothing.
    const fade = ctx.createRadialGradient(0, 0, MATCH_RADIUS_MAX - 40, 0, 0, ZONES_END);
    fade.addColorStop(0, `rgba(127,212,255,${light})`);
    fade.addColorStop(1, "rgba(127,212,255,0)");
    ctx.beginPath();
    ctx.arc(0, 0, to, 0, 2 * Math.PI);
    ctx.arc(0, 0, from, 0, 2 * Math.PI, true);
    ctx.fillStyle = fade;
    ctx.fill();
  }

  const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, NETWORK_RADIUS);
  glow.addColorStop(0, "rgba(127,212,255,0.36)");
  glow.addColorStop(1, "rgba(127,212,255,0.31)");
  ctx.beginPath();
  ctx.arc(0, 0, NETWORK_RADIUS, 0, 2 * Math.PI);
  ctx.fillStyle = glow;
  ctx.fill();

  // Only the rings where there are people. They fade in and out as the scale slides.
  const rings = GUIDE_PERCENTS.map((p, i) => {
    const radius = matchRadius(p / 100, orbits);
    const shown = Math.min((radius - NETWORK_RADIUS) / (MATCH_RADIUS_MIN - NETWORK_RADIUS), (ZONES_END - radius) / (ZONES_END - MATCH_RADIUS_MAX));
    return { radius, shown: Math.min(1, shown), alpha: 0.5 - i * 0.08 };
  }).filter((ring) => ring.shown > 0);
  ctx.lineWidth = 1 / scale;
  for (const { radius, shown, alpha } of rings) {
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, 2 * Math.PI);
    ctx.strokeStyle = `rgba(244,248,255,${alpha * shown})`;
    ctx.stroke();
  }

  ctx.restore();
}

/** The ring someone is on and, with `line`, how far that is from "You": dotted, since it isn't a path to them. */
function drawDistance(ctx: CanvasRenderingContext2D, scale: number, n: NodeObject<GNode>, alpha: number, line: boolean) {
  const x = n.x ?? 0;
  const y = n.y ?? 0;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = n.color;
  ctx.beginPath();
  ctx.arc(0, 0, Math.hypot(x, y), 0, 2 * Math.PI);
  ctx.lineWidth = 7 / scale;
  ctx.globalAlpha = alpha * 0.18;
  ctx.stroke();
  ctx.lineWidth = 1.75 / scale;
  ctx.globalAlpha = alpha * 0.95;
  ctx.stroke();
  if (line) {
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(x, y);
    ctx.lineWidth = 2.5 / scale;
    ctx.lineCap = "round";
    ctx.setLineDash([0, 7 / scale]);
    ctx.stroke();
  }
  ctx.restore();
}

/** Where on the line the % covers nothing, as a part of the way there: the middle if it can be. */
function distanceSpot(n: GNode, scale: number, taken: Box[]) {
  const free = (part: number) => !taken.some((b) => touch(b, textBox(n.home.x * part * scale, n.home.y * part * scale, 44)));
  return [0.5, 0.44, 0.56, 0.38, 0.62, 0.32, 0.68, 0.74].find(free) ?? 0.5;
}

/** The % on the line from "You" to someone, over everything else. */
function drawDistanceLabel(ctx: CanvasRenderingContext2D, scale: number, font: string, n: NodeObject<GNode>, alpha: number, part: number) {
  const x = (n.x ?? 0) * part;
  const y = (n.y ?? 0) * part;
  const [w, h] = [46 / scale, 22 / scale];
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.beginPath();
  ctx.roundRect(x - w / 2, y - h / 2, w, h, h / 2);
  ctx.fillStyle = SPACE;
  ctx.fill();
  ctx.lineWidth = 1.5 / scale;
  ctx.strokeStyle = n.color;
  ctx.stroke();
  ctx.font = `600 ${13 / scale}px ${font}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#F4F8FF";
  ctx.fillText(n.pct ?? "", x, y);
  ctx.restore();
}
