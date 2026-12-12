"use client";

// Rendered client-only (see universe-screen.tsx: dynamic import with ssr:false).
import { useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import ForceGraph2D, { type ForceGraphMethods, type LinkObject, type NodeObject } from "react-force-graph-2d";
import { constellationsFor, isClear, looseStarsFor, type Constellation } from "@/lib/constellations";
import { castStars, peopleTheOrbits, type Cast, type Star } from "@/lib/crowd";
import { AT_REST } from "@/lib/galaxy";
import { galaxyStage } from "@/lib/galaxy-stage";
import {
  CONTACT_RADIUS,
  GUIDE_PERCENTS,
  MATCH_RADIUS_MAX,
  MATCH_RADIUS_MIN,
  bendAround,
  fitView,
  matchPercent,
  matchRadius,
  placeCard,
  placeLabels,
  planetBox,
  polar,
  routeLength,
  routeThrough,
  stretch,
  touch,
  type Box,
  type Label,
  type Route,
  type Side,
  type View,
} from "@/lib/graph-layout";
import { breathAt, drawnAt, flightAt, flowAt, planFlights, type Flight } from "@/lib/graph-motion";
import { PLANET_SCALE, planetSpriteAt } from "@/lib/planet";
import { CONTACT_COLOR, LENSES, WILDCARD_COLOR, type Contact, type Match } from "@/lib/types";
import { useT } from "./i18n";

type GNode = {
  id: string;
  name: string;
  kind: "me" | "contact" | "match";
  color: string;
  group: string; // who they fly in with: your contacts, or their lens
  r: number; // screen pixels, whatever the zoom
  home: { x: number; y: number }; // their place on the graph
  fx: number; // where they are this frame, on their way there (lib/graph-motion.ts)
  fy: number;
  ringed?: boolean;
  top?: boolean; // one of the strongest matches: larger, with a glow
  matchId?: string;
  pct?: string | null; // "82%" for matches with a score
  leadsTo?: string[]; // your contacts: the matches they can introduce you to
};
/** What the canvas writes itself, in the page's language. */
type Words = { you: string; yourNetwork: string; alreadyKnow: string; wildcard: string; knows: (names: string[]) => string };
type GLink = {
  // The nodes themselves: with ids, links would vanish for a frame each time the data changes.
  source: GNode;
  target: GNode;
  /**
   * "tie": you and your contact. "warm": the way to a match, through a contact or straight
   * from you. "none": a match nobody leads to, so you would write to them directly.
   */
  kind: "tie" | "warm" | "none";
  leads?: boolean; // a tie that a warm path goes through
  strong?: boolean; // a tie you can count on
  bend: number; // lib/graph-layout.ts
  bendToContact: number; // for a warm path through a contact: how its first leg bends
  matchId?: string;
};

const LENS_COLOR = Object.fromEntries(LENSES.map((l) => [l.id, l.color])) as Record<string, string>;
const colorOf = (m: Match) => (m.lens === "wildcard" ? WILDCARD_COLOR : LENS_COLOR[m.lens]);
const YOU_COLOR = "#7FD4FF";
const INK = "#F4F8FF";
/** Constellations are paler than anyone on the graph: their stars aren't people. */
const SKY_COLOR = "#BFDDF5";
const SPACE = "#03060C"; // --background in app/globals.css
/** Edge of the lit "Your network" disc, between your contacts and the 100% ring. */
const NETWORK_RADIUS = 140;
/** How far a top match glows, in planet radii. */
const GLOW = 2.5;
/** The galaxy's disc, laid under the graph: its edge is where the farthest matches go. */
const DISC_RADIUS = MATCH_RADIUS_MAX;
/** How large someone is while they're still a star, in screen pixels. */
const STAR_RADIUS = 3;
/** The camera needs this long to rise over the galaxy, and this long to follow when people arrive and the graph makes room. */
const RISE_MS = 1250;
const SETTLE_MS = 650;
/** How long the rings, "You" and the lines take to appear, as the galaxy fades. */
const REVEAL_MS = 700;
/** Constellations keep clear of everyone on the graph and their names. */
const SKY_FROM = MATCH_RADIUS_MAX + 45;
/** They wait until the galaxy has faded, and then take this long to light up or go dark. */
const SKY_AFTER_MS = 1300;
const SKY_MS = 900;
/** How far out the graph can be zoomed, from where everyone fits: any farther and the planets pile up. */
const FARTHEST = 0.42;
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

const REDUCED_MOTION = "(prefers-reduced-motion: reduce)";
const watchReducedMotion = (onChange: () => void) => {
  const query = matchMedia(REDUCED_MOTION);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
};

let stars: Star[] | null = null;
/** The stars of the galaxy that can turn into someone. Always the same, so they're worked out once. */
const galaxyStars = () => (stars ??= peopleTheOrbits().stars);

/** A node with a place to go to. Where it is on the way there is worked out every frame. */
const fliesTo = ({ fx, fy }: { fx: number; fy: number }) => ({ home: { x: fx, y: fy }, fx: 0, fy: 0 });

export default function UniverseGraph(props: {
  meName: string;
  contacts: Contact[];
  matches: Match[]; // includes the wildcards last, when they are switched on
  top: Set<string>; // the strongest of them (lib/visible-matches.ts)
  highlight: string | null; // pointed at in the list
  view: View; // what lies over the graph
  loading: boolean; // more people may be on their way
  open: string | null; // whose card is open
  card: React.ReactNode;
  onSelect: (matchId: string | null) => void; // null: clicked empty space
}) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const fgRef = useRef<ForceGraphMethods<NodeObject<GNode>, LinkObject<GNode, GLink>> | undefined>(undefined);
  const [size, setSize] = useState({ w: 600, h: 520 });
  // Canvas can't read CSS variables, so the resolved font family is looked up once.
  const [font, setFont] = useState("sans-serif");
  /** Nothing moves: everyone is in place, the lines are finished and no light flows along them. */
  const still = useSyncExternalStore(watchReducedMotion, () => matchMedia(REDUCED_MOTION).matches);
  const t = useT();
  /** What the canvas writes itself, in the page's language. */
  const words: Words = {
    you: t.universe.you,
    yourNetwork: t.universe.yourNetwork,
    alreadyKnow: t.universe.alreadyKnow,
    wildcard: t.match.wildcard,
    knows: (names) => (names.length === 1 ? t.intro.knows(names[0]) : t.universe.knowsSome(names.length)),
  };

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
    const me: GNode = { id: "me", name: props.meName, kind: "me", group: "me", color: YOU_COLOR, r: 10 * planet, ...fliesTo({ fx: 0, fy: 0 }) };
    const nodes: GNode[] = [me];
    const links: GLink[] = [];
    const contacts = new Map<string, GNode>();
    const ties = new Map<string, GLink>();

    props.contacts.forEach((c, i) => {
      const node: GNode = { id: c.id, name: c.name, kind: "contact", group: "contact", color: CONTACT_COLOR, r: 4.5 * planet, ...fliesTo(polar(i, props.contacts.length, CONTACT_RADIUS)) };
      nodes.push(node);
      contacts.set(c.id, node);
      const strong = c.cercania !== "Débil" || c.confianza === "Sí";
      const tie: GLink = { source: me, target: node, kind: "tie", strong, bend: 0, bendToContact: 0 };
      links.push(tie);
      ties.set(c.id, tie);
    });

    // Distance from "You" encodes the match %: 100% on the closest guide ring, 0% on the
    // farthest (lib/graph-layout.ts). Live Nova wildcards sit by their Nova fit like
    // everyone else; mock ones, with no fit, on the outer edge. Wildcards come last: one
    // goes to the upper right and several spread around the right side, where there is
    // width to spare. Without any, the first match starts half a step from the top.
    const n = props.matches.length;
    const step = (2 * Math.PI) / Math.max(n, 1);
    const wild = props.matches.filter((m) => m.lens === "wildcard").length;
    const lastWild = wild === 1 || wild === n ? WILDCARD_ANGLE : ((wild - 1) / 2) * step;
    const offset = wild ? lastWild + step : -Math.PI / 2 + step / 2;
    props.matches.forEach((m, i) => {
      const color = colorOf(m);
      const top = props.top.has(m.id);
      const node: GNode = {
        id: `m:${m.id}`,
        name: m.name,
        kind: "match",
        group: m.lens,
        color,
        // Wildcards are the ones from outside your network: as big as a top match, so they stand out.
        r: (m.lens === "wildcard" ? 20 : top ? 19 : 13) * planet,
        top,
        ringed: m.lens === "wildcard",
        matchId: m.id,
        pct: matchPercent(m.score),
        ...fliesTo(polar(i, n, matchRadius(m.score), offset)),
      };
      nodes.push(node);
      const hops = m.warmPath?.hops ?? [];
      const via = hops.length === 3 ? contacts.get(hops[1].id) : undefined;
      const tie = via && ties.get(via.id);
      if (via && tie) {
        const bend = bendAround(via.home, node.home);
        // The first path through a contact decides how the line to them bends: the same way, so
        // the two legs read as one line. Any other path through them shares it.
        if (!tie.leads) Object.assign(tie, { leads: true, bend: Math.sign(bend) * 0.1 });
        Object.assign(via, { r: 8 * planet, leadsTo: [...(via.leadsTo ?? []), m.name] });
        links.push({ source: via, target: node, kind: "warm", bend, bendToContact: tie.bend, matchId: m.id });
      } else if (hops.length === 2) {
        links.push({ source: me, target: node, kind: "warm", bend: 0, bendToContact: 0, matchId: m.id });
      } else if (m.source !== "nova") {
        links.push({ source: me, target: node, kind: "none", bend: 0, bendToContact: 0, matchId: m.id });
      }
      // Nova people get no line at all: nobody in your network leads to them (#46).
    });
    // Ring labels run between the last match and the first, so they never land on a node.
    return { nodes, links, guideAngle: offset - step / 2 };
  }, [props.meName, props.contacts, props.matches, props.top, planet]);

  const motion = useRef<{
    data: typeof data | null;
    /** When this screen opened, and when the galaxy starts to turn into the graph (null: waiting for someone to show). */
    opened: number | null;
    begin: number | null;
    cast: Cast;
    flights: Map<string, Flight>;
    /** The last things the galaxy was told, so it's only told once. */
    told: { aim: string; hidden: number; fade: number };
  }>({ data: null, opened: null, begin: null, cast: new Map(), flights: new Map(), told: { aim: "", hidden: 0, fade: 1 } });
  const clock = () => (still ? Infinity : performance.now());
  /** How far along someone is this frame. "You" never move. */
  const progress = (id: string) => {
    const flight = motion.current.flights.get(id);
    return flight ? flightAt(flight, clock()) : { x: 0, y: 0, out: 1, landed: revealed() };
  };
  /** How much of the graph itself is there yet, from 0 to 1: it appears as the galaxy fades. */
  const revealed = () => {
    const { begin } = motion.current;
    if (begin === null) return 0;
    return still ? 1 : Math.min(1, Math.max(0, (performance.now() - begin) / REVEAL_MS));
  };
  /** Keeps the galaxy under the graph, and takes it apart as its stars become people. */
  const directGalaxy = (now: number) => {
    const fg = fgRef.current;
    const { begin, cast, told } = motion.current;
    const box = wrapRef.current?.getBoundingClientRect();
    if (!fg || !box) return;
    const begun = begin !== null && now >= begin;
    // While more people may come, a faint galaxy stays for them to come from.
    const fade = !begun ? 1 : props.loading ? 0.3 : 0;
    if (told.fade !== 0 || fade !== 0) {
      const you = fg.graph2ScreenCoords(0, 0);
      const aim = { x: box.left + you.x, y: box.top + you.y, radius: DISC_RADIUS * fg.zoom() };
      const key = [aim.x, aim.y, aim.radius].map(Math.round).join();
      if (key !== told.aim) galaxyStage.tell({ type: "aim", ...aim });
      told.aim = key;
    }
    if (begun && cast.size !== told.hidden) {
      galaxyStage.tell({ type: "hide", people: [...cast.values()].map((c) => c.star.person) });
      told.hidden = cast.size;
    }
    if (fade !== told.fade) galaxyStage.tell({ type: "fade", to: fade });
    told.fade = fade;
  };
  /** Puts everyone where they are this frame. */
  const moveEveryone = () => {
    const now = performance.now();
    const m = motion.current;
    const galaxyTime = still ? null : galaxyStage.seconds();
    m.opened ??= now;
    const anyone = data.nodes.length > 1;
    // The lenses start loading a moment after this screen opens, so it may have looked as if nobody was coming.
    if (m.begin !== null && now < m.begin && !anyone && props.loading) m.begin = null;
    if (m.begin === null && (anyone || !props.loading)) {
      m.begin = galaxyTime === null ? now : Math.max(m.opened + RISE_MS, now + SETTLE_MS);
    }
    if (m.data !== data) {
      m.data = data;
      const waiting = m.begin !== null && now < m.begin;
      // Someone else came in before it began: the graph made room, so let the camera get there.
      if (waiting && galaxyTime !== null) m.begin = Math.max(m.begin!, now + SETTLE_MS);
      const start = Math.max(now, m.begin ?? now);
      const people = data.nodes.filter((n) => n.kind !== "me");
      // Each person is one of the stars, caught where it will be when they set off.
      m.cast = castStars(waiting ? new Map() : m.cast, people, galaxyStars(), (galaxyTime ?? AT_REST) + (start - now) / 1000, DISC_RADIUS);
      m.flights = planFlights(waiting ? new Map() : m.flights, people.map((n) => ({ ...n, star: m.cast.get(n.id)?.from })), start);
    }
    for (const n of data.nodes as NodeObject<GNode>[]) {
      const { x, y } = progress(n.id);
      Object.assign(n, { x, y, fx: x, fy: y });
    }
    if (galaxyTime !== null) directGalaxy(now);
  };

  /** How far the camera moved down to keep the open person above the sheet, to undo it later. */
  const lowered = useRef(0);
  const { area, overlays, card: cardArea } = props.view;

  /** Where the camera goes so that everyone fits between the overlays, with their labels. */
  const fitted = useMemo(() => {
    const side = compact ? 40 : PAD.x;
    const people = data.nodes
      .filter((n) => n.kind === "match")
      .map((n) => ({ ...n.home, room: { l: side, r: side, t: PAD.top, b: PAD.bottom } }));
    const widest = (area.r - area.l) / 2 - side;
    const tallest = (area.b - area.t - PAD.top - PAD.bottom) / 2;
    return fitView(people, { area, overlays }, Math.max(0.2, Math.min(widest, tallest) / MATCH_RADIUS_MIN));
  }, [data, compact, area, overlays]);

  useEffect(() => {
    const { k, x, y } = fitted;
    const fit = (ms: number) => {
      lowered.current = 0;
      fgRef.current?.centerAt((size.w / 2 - x) / k, (size.h / 2 - y) / k, ms);
      fgRef.current?.zoom(k, ms);
    };
    // Alone at the start, be in place at once: otherwise the library opens on its own close-up of "You".
    if (data.nodes.length === 1) return fit(0);
    // Before the graph appears there is nobody to see the camera move, and the galaxy needs to know where to go.
    const { begin } = motion.current;
    if (begin === null || performance.now() < begin) return fit(0);
    const t = setTimeout(() => fit(400), 60);
    return () => clearTimeout(t);
  }, [data, size.w, size.h, fitted]);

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
    const { x, y, side } = placeCard({ ...at, r: openNode.r }, { w: el.offsetWidth, h: el.offsetHeight }, cardArea, overlays, before);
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
   * Who is under the pointer. The library checks clicks against a picture it repaints
   * every 0.8 s at most, so one right after the camera moves would miss.
   */
  const nodeAt = (e: { clientX: number; clientY: number }, counts: (n: GNode) => boolean): GNode | null => {
    const fg = fgRef.current;
    const box = wrapRef.current?.getBoundingClientRect();
    if (!fg || !box) return null;
    let nearest: { node: GNode; away: number } | null = null;
    for (const n of data.nodes as NodeObject<GNode>[]) {
      if (!counts(n) || progress(n.id).out === 0) continue;
      const at = fg.graph2ScreenCoords(n.x ?? 0, n.y ?? 0);
      const away = Math.hypot(at.x - (e.clientX - box.left), at.y - (e.clientY - box.top));
      if (away <= n.r + reach && (!nearest || away < nearest.away)) nearest = { node: n, away };
    }
    return nearest?.node ?? null;
  };
  /** Only the matches have a card to open. */
  const personAt = (e: { clientX: number; clientY: number }) => nodeAt(e, (n) => !!n.matchId)?.matchId ?? null;

  /** The labels that have room this frame, by node; filled in before the nodes are drawn. */
  const labelled = useRef(new Map<string, Label>());
  /** What the labels and planets cover, and what they were placed for: they only move when one of those changes, not on every frame. */
  const taken = useRef<Box[]>([]);
  const placedFor = useRef<unknown[]>([]);
  /** The node pointed at on the graph. They may have left it since. */
  const [hovered, setHovered] = useState<string | null>(null);
  const pointedAt = data.nodes.find((n) => n.id === hovered);
  /**
   * Who stands out while the rest steps back: a match and the contact who leads to them, or a
   * contact and everyone they lead to. Null: nobody in particular.
   */
  const lit = useMemo(() => {
    if (!props.highlight && pointedAt?.leadsTo) {
      return new Set([pointedAt.id, ...data.links.filter((l) => l.matchId && l.source === pointedAt).map((l) => l.target.id)]);
    }
    const id = props.highlight ?? pointedAt?.matchId ?? props.open;
    if (!id) return null;
    const via = data.links.find((l) => l.matchId === id && l.source.kind === "contact")?.source.id;
    return new Set([`m:${id}`, ...(via ? [via] : [])]);
  }, [data, props.highlight, props.open, pointedAt]);

  /** The sky around the graph. The list lies over it, so it doesn't count: it would move them. */
  const sky = useMemo(() => constellationsFor({ l: 0, r: size.w, t: area.t, b: size.h }), [size.w, size.h, area.t]);
  const looseStars = useMemo(() => looseStarsFor({ l: 0, r: size.w, t: 0, b: size.h }), [size.w, size.h]);
  /** How lit each constellation is this frame, on its way to how lit it should be. */
  const skyNow = useRef<{ lit: number[]; at: number }>({ lit: [], at: 0 });
  const drawSky = (ctx: CanvasRenderingContext2D, scale: number, centre: { x: number; y: number }) => {
    const now = performance.now();
    const { begin } = motion.current;
    const ready = begin !== null && (still || now > begin + SKY_AFTER_MS);
    const step = still ? 1 : Math.min(100, now - skyNow.current.at) / SKY_MS;
    const you = { x: size.w / 2 - centre.x * scale, y: size.h / 2 - centre.y * scale };
    // Quiet around the graph as it opens, and brighter the smaller it gets and the more there is to fill.
    const smaller = Math.min(1, Math.max(0, (1 - scale / fitted.k) / 0.4));
    const strength = (0.7 + 0.3 * smaller) * (lit ? 0.5 : 1);
    ctx.save();
    ctx.translate(centre.x - size.w / 2 / scale, centre.y - size.h / 2 / scale);
    ctx.scale(1 / scale, 1 / scale); // from here on, in screen pixels
    // They come out little by little as the galaxy goes, and stay dim behind the graph.
    const out = begin === null ? 0 : still ? 1 : Math.min(1, Math.max(0, (now - begin) / (SKY_AFTER_MS + SKY_MS)));
    if (out > 0) {
      for (const { x, y, r, alpha, color, pace } of looseStars) {
        const behind = Math.hypot(x - you.x, y - you.y) < SKY_FROM * scale ? 0.5 : 1;
        const twinkle = still ? 1 : 0.8 + 0.2 * Math.sin((now / 1000) * pace + x);
        ctx.globalAlpha = alpha * twinkle * behind * out * (lit ? 0.6 : 1);
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, 2 * Math.PI);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }
    skyNow.current = {
      at: now,
      lit: sky.map((c, i) => {
        const goal = ready && isClear(c, { ...you, r: SKY_FROM * scale }, overlays) ? 1 : 0;
        const before = skyNow.current.lit[i] ?? 0;
        const next = before + Math.max(-step, Math.min(step, goal - before));
        if (next > 0) drawConstellation(ctx, c, next, strength, still ? 0 : now / 1000);
        return next;
      }),
    };
    ctx.restore();
  };

  /** The line to someone this frame: a thread that comes with them, lit up once they land. */
  const drawLink = (l: GLink, ctx: CanvasRenderingContext2D, scale: number) => {
    const { flights } = motion.current;
    const flight = flights.get(l.target.id);
    if (!flight) return;
    const now = clock();
    const via = l.source.kind === "contact" ? l.source : undefined;
    const viaFlight = via && flights.get(via.id);
    const { out } = progress(l.target.id);
    const chosen = !!lit?.has(l.target.id) && (l.kind !== "tie" || !!l.leads);
    // Whoever is pointed at keeps their whole path; everything else steps back.
    const strength = !lit ? 1 : chosen ? 1.5 : 0.22;
    const at = (n: GNode) => ({ x: n.fx, y: n.fy });
    // Straight between two stars, and bent into an orbit as they reach their place.
    const leg = routeThrough([at(l.source), at(l.target)], [l.bend * out]);

    ctx.save();
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.globalAlpha = revealed();
    // Every line starts as one of the galaxy's, and turns into what it is on the way.
    if (out < 1 && (l.kind !== "warm" && !l.leads)) strokeRoute(ctx, leg, hexA(l.target.color, 0.6 * (1 - out)), 1.3 / scale);
    if (l.kind === "none") {
      const breath = still ? 0.5 : breathAt(now, l.target.home.x / 97);
      ctx.setLineDash([3 / scale, 6 / scale]);
      strokeRoute(ctx, leg, hexA(INK, chosen ? 0.75 : (0.2 + 0.24 * breath) * strength), (chosen ? 1.6 : 1) / scale);
    } else if (l.kind === "tie" && !l.leads) {
      strokeRoute(ctx, leg, hexA(INK, (l.strong ? 0.26 : 0.16) * strength), (l.strong ? 1.2 : 0.8) / scale);
    } else {
      const drawn = drawnAt(flight, now, viaFlight);
      const end = l.kind === "tie" ? YOU_COLOR : l.target.color;
      // As thin as the lines of the galaxy, until the light gets here.
      if (drawn < 1) strokeRoute(ctx, leg, hexA(end, Math.min(1, 0.55 * strength)), 1.3 / scale);
      const line = stretch(leg, 0, routeLength(leg) * drawn);
      if (line.length) drawGlowingLine(ctx, scale, line, leg, end, strength);
      if (line.length && drawn < 1) drawSpark(ctx, scale, line[line.length - 1], end);
      if (l.kind === "warm" && !still) {
        // Light goes all the way, from "You", so it needs the first leg too.
        const route = via ? routeThrough([{ x: 0, y: 0 }, at(via), at(l.target)], [l.bendToContact, l.bend]) : leg;
        for (const head of flowAt(routeLength(route), flight, now, viaFlight)) drawLight(ctx, scale, route, head, l.target.color, strength);
      }
    }
    ctx.restore();
  };

  return (
    <div
      ref={wrapRef}
      className="absolute inset-0 overflow-hidden"
      onPointerMove={(e) => {
        // A finger doesn't point at anyone, and the open card isn't part of the graph.
        if (e.pointerType !== "mouse" || e.buttons) return;
        setHovered(e.target instanceof HTMLCanvasElement ? (nodeAt(e, (n) => !!n.matchId || !!n.leadsTo)?.id ?? null) : null);
      }}
      onPointerLeave={() => setHovered(null)}
    >
      <ForceGraph2D<GNode, GLink>
        ref={fgRef}
        width={size.w}
        height={size.h}
        graphData={data}
        backgroundColor="rgba(0,0,0,0)"
        cooldownTicks={30}
        enableNodeDrag={false}
        // The light on the paths never stops, so neither does the drawing, unless nothing moves.
        autoPauseRedraw={still}
        minZoom={fitted.k * FARTHEST}
        linkCanvasObject={(l, ctx, scale) => drawLink(l, ctx, scale)}
        linkPointerAreaPaint={() => {}} // a click on a line is a click on what's behind it
        onBackgroundClick={(e) => props.onSelect(personAt(e))}
        onNodeClick={(n, e) => {
          const id = personAt(e);
          if (id || n.matchId) props.onSelect(id); // your contacts have no card, and don't close one
        }}
        onRenderFramePre={(ctx, scale) => {
          moveEveryone();
          const centre = fgRef.current?.centerAt() ?? { x: 0, y: 0 };
          const seen = [data, scale, centre.x, centre.y, size, font, lit, area, overlays, words.you];
          if (seen.some((value, i) => value !== placedFor.current[i])) {
            placedFor.current = seen;
            // Labels are placed for where everyone will land, so they don't switch sides on the way.
            const onScreen = data.nodes.map((n) => {
              const { weight, px } = labelStyle(n);
              ctx.font = `${weight} ${px}px ${font}`;
              const name = ctx.measureText(labelText(n, words.you)).width;
              ctx.font = `${NOTE.weight} ${NOTE.px}px ${font}`;
              const note = noteOf(n, words);
              return {
                id: n.id,
                x: n.home.x * scale,
                y: n.home.y * scale,
                r: n.r,
                w: Math.max(name, note ? ctx.measureText(note).width : 0) + 6,
                h: note ? TWO_LINES : px + 3,
                // You, the contacts who lead to a match, the matches from strongest to weakest, and
                // the rest of your contacts. The list and the cards name any match left out.
                rank: n.kind === "me" ? 4 : n.leadsTo ? 3 : n.kind === "match" ? 1 + parseInt(n.pct ?? "0", 10) / 100 : 0,
              };
            });
            const left = centre.x * scale - size.w / 2;
            const top = centre.y * scale - size.h / 2;
            const panel = { l: left + area.l + EDGE, r: left + area.r - EDGE, t: top + area.t, b: top + area.b - EDGE };
            const covered = overlays.map((o) => ({ l: left + o.l, r: left + o.r, t: top + o.t, b: top + o.b }));
            labelled.current = placeLabels(onScreen, panel, [...(lit ?? [])], covered);
            taken.current = [...[...labelled.current.values()].map((l) => l.box), ...onScreen.map(planetBox)];
          }
          drawSky(ctx, scale, centre);
          ctx.save();
          ctx.globalAlpha = revealed();
          drawGuides(ctx, scale, font, data.guideAngle, taken.current, words);
          ctx.restore();
        }}
        onRenderFramePost={moveCard}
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
          const shown = revealed();
          if (shown === 0) return; // for now they're still in the galaxy
          const r = (n.kind === "me" ? n.r : STAR_RADIUS + (n.r - STAR_RADIUS) * out) / scale;
          const dim = lit && n.kind !== "me" && !lit.has(n.id);
          const focus = lit?.has(n.id);

          if (n.kind === "me") {
            // You are the star: everything else is lit from here.
            const g = ctx.createRadialGradient(x, y, 0, x, y, r * 5);
            g.addColorStop(0, "rgba(255,255,255,1)");
            g.addColorStop(0.17, "rgba(226,245,255,0.95)");
            g.addColorStop(0.26, hexA(n.color, 0.5));
            g.addColorStop(0.55, hexA(n.color, 0.14));
            g.addColorStop(1, hexA(n.color, 0));
            ctx.save();
            ctx.globalAlpha = shown;
            ctx.fillStyle = g;
            ctx.beginPath();
            ctx.arc(x, y, r * 5, 0, 2 * Math.PI);
            ctx.fill();
            ctx.restore();
          } else if (n.kind === "contact") {
            drawContact(ctx, scale, { x, y, r }, out, dim ? 0.45 : 1, !!n.leadsTo, !!focus);
          } else {
            const half = (r * PLANET_SCALE) / 2;
            ctx.save();
            ctx.translate(x, y);
            ctx.globalAlpha = dim ? 0.5 : 1;
            if (out < 1) {
              // The glow they had as a star, until the planet is there.
              const g = ctx.createRadialGradient(0, 0, 0, 0, 0, r * 3.6);
              g.addColorStop(0, hexA(n.color, 0.55 * (1 - out)));
              g.addColorStop(1, hexA(n.color, 0));
              ctx.fillStyle = g;
              ctx.beginPath();
              ctx.arc(0, 0, r * 3.6, 0, 2 * Math.PI);
              ctx.fill();
            }
            if (n.top) {
              const g = ctx.createRadialGradient(0, 0, r * 0.9, 0, 0, r * GLOW);
              g.addColorStop(0, hexA(n.color, 0.7 * out));
              g.addColorStop(0.35, hexA(n.color, 0.3 * out));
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
            // Sprites are lit from the left, so turn each one to face the centre.
            ctx.rotate(Math.atan2(y, x));
            ctx.drawImage(planetSpriteAt(n.id.replace(/^m:/, ""), n.color, !!n.ringed, n.r * devicePixelRatio), -half, -half, half * 2, half * 2);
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
          // Contacts who lead nowhere yet are there, but they don't ask to be read.
          const quiet = n.kind === "contact" && !n.leadsTo;
          const { weight, px } = labelStyle(n);
          label(labelText(n, words.you), weight, px, 1, hexA(INK, dim ? (quiet ? 0.45 : 0.62) : quiet ? 0.72 : 1));
          const note = noteOf(n, words);
          const noteColor = n.kind === "contact" ? YOU_COLOR : n.color;
          if (note) label(note, NOTE.weight, NOTE.px, 18, dim ? hexA(noteColor, 0.62) : noteColor);
          ctx.restore();
        }}
      />

      {/* No blur behind it: it would slow the camera move. */}
      {props.open && props.card && (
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
const labelStyle = (n: GNode) => (n.kind === "contact" && !n.leadsTo ? { weight: 500, px: 12 } : { weight: 600, px: 14 });
/** The line under a name: a match's percentage, or who a contact can introduce you to. */
const noteOf = (n: GNode, words: Words) =>
  n.kind === "match" ? (n.pct ?? words.wildcard) : n.leadsTo ? words.knows(n.leadsTo) : null;
const NOTE = { weight: 600, px: 13 };
/** How tall a name with a note is. */
const TWO_LINES = 33;

/**
 * Someone you already know: a small light like yours, not a planet. Those who can introduce
 * you to a match are brighter and have a ring.
 */
function drawContact(ctx: CanvasRenderingContext2D, scale: number, { x, y, r }: { x: number; y: number; r: number }, out: number, alpha: number, leads: boolean, focus: boolean) {
  const reach = r * (leads ? 3.4 : 2.6);
  const g = ctx.createRadialGradient(x, y, 0, x, y, reach);
  g.addColorStop(0, hexA(INK, leads ? 1 : 0.85));
  g.addColorStop(0.2, hexA(INK, leads ? 0.95 : 0.6));
  g.addColorStop(0.32, hexA(YOU_COLOR, leads ? 0.55 : 0.3));
  g.addColorStop(1, hexA(YOU_COLOR, 0));
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, reach, 0, 2 * Math.PI);
  ctx.fill();
  if (leads) {
    ctx.beginPath();
    ctx.arc(x, y, r + 3 / scale, 0, 2 * Math.PI);
    ctx.lineWidth = (focus ? 2 : 1.5) / scale;
    ctx.strokeStyle = hexA(focus ? INK : YOU_COLOR, 0.9 * out);
    ctx.stroke();
  }
  ctx.restore();
}

function strokeRoute(ctx: CanvasRenderingContext2D, route: Route, style: string | CanvasGradient, width: number) {
  if (route.length < 2) return;
  ctx.beginPath();
  ctx.moveTo(route[0].x, route[0].y);
  for (const { x, y } of route.slice(1)) ctx.lineTo(x, y);
  ctx.strokeStyle = style;
  ctx.lineWidth = width;
  ctx.stroke();
}

/** A gradient from one end of a line to the other. */
function gradientAlong(ctx: CanvasRenderingContext2D, route: Route, stops: [number, string][]) {
  const [a, b] = [route[0], route[route.length - 1]];
  const gradient = ctx.createLinearGradient(a.x, a.y, b.x, b.y);
  for (const [at, color] of stops) gradient.addColorStop(at, color);
  return gradient;
}

/**
 * One leg of a warm path, going from your colour to `end`. The glow is wider, fainter strokes:
 * a canvas shadow looks the same and is far too slow to draw on every frame.
 */
function drawGlowingLine(ctx: CanvasRenderingContext2D, scale: number, line: Route, leg: Route, end: string, strength: number) {
  const stroke = (width: number, alpha: number) => {
    const a = Math.min(1, alpha * strength);
    strokeRoute(ctx, line, gradientAlong(ctx, leg, [[0, hexA(YOU_COLOR, a)], [0.7, hexA(end, a)]]), width / scale);
  };
  stroke(11, 0.1);
  stroke(5.5, 0.2);
  stroke(2, 0.8);
}

/** How long the light on a path is, in graph units. */
const LIGHT_LENGTH = 52;

/** A light on its way to someone: bright at the head, fading out behind it. */
function drawLight(ctx: CanvasRenderingContext2D, scale: number, route: Route, head: number, color: string, strength: number) {
  const tail = stretch(route, head - LIGHT_LENGTH, head);
  if (tail.length < 2) return;
  const a = Math.min(1, strength);
  ctx.globalCompositeOperation = "lighter";
  strokeRoute(ctx, tail, gradientAlong(ctx, tail, [[0, hexA(color, 0)], [1, hexA(color, 0.5 * a)]]), 7 / scale);
  strokeRoute(ctx, tail, gradientAlong(ctx, tail, [[0, hexA(INK, 0)], [1, hexA(INK, 0.95 * a)]]), 2.6 / scale);
  drawSpark(ctx, scale, tail[tail.length - 1], color, a);
}

function drawSpark(ctx: CanvasRenderingContext2D, scale: number, { x, y }: { x: number; y: number }, color: string, alpha = 1) {
  const r = 8 / scale;
  const glow = ctx.createRadialGradient(x, y, 0, x, y, r);
  glow.addColorStop(0, hexA(INK, alpha));
  glow.addColorStop(0.25, hexA(INK, 0.7 * alpha));
  glow.addColorStop(0.45, hexA(color, 0.4 * alpha));
  glow.addColorStop(1, hexA(color, 0));
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, 2 * Math.PI);
  ctx.fill();
}

/** A constellation: its stars come out first, and then its lines draw themselves from one to the next. */
function drawConstellation(ctx: CanvasRenderingContext2D, { stars, lines }: Constellation, lit: number, strength: number, seconds: number) {
  const drawn = Math.max(0, lit * 1.5 - 0.5) * lines.length;
  ctx.strokeStyle = hexA(SKY_COLOR, 0.46 * strength);
  ctx.lineWidth = 1;
  ctx.beginPath();
  lines.slice(0, Math.ceil(drawn)).forEach(([from, to], i) => {
    const [a, b] = [stars[from], stars[to]];
    const part = Math.min(1, drawn - i);
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(a.x + (b.x - a.x) * part, a.y + (b.y - a.y) * part);
  });
  ctx.stroke();
  for (const [i, { x, y, bright }] of stars.entries()) {
    const twinkle = 1 + 0.22 * Math.sin(seconds * 1.3 + i * 2.1 + x);
    const r = 0.8 + bright * 0.55;
    const alpha = Math.min(1, lit * 2) * strength * twinkle;
    const glow = ctx.createRadialGradient(x, y, 0, x, y, r * 5);
    glow.addColorStop(0, hexA(SKY_COLOR, 0.5 * Math.min(1, alpha)));
    glow.addColorStop(0.4, hexA(SKY_COLOR, 0.12 * Math.min(1, alpha)));
    glow.addColorStop(1, hexA(SKY_COLOR, 0));
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(x, y, r * 5, 0, 2 * Math.PI);
    ctx.fill();
    ctx.fillStyle = hexA(INK, Math.min(1, 0.8 * alpha));
    ctx.beginPath();
    ctx.arc(x, y, r, 0, 2 * Math.PI);
    ctx.fill();
  }
}

/** Where the name of the disc may go: the top first, then the bottom, then away from them on both sides. */
const NAME_ANGLES = [0, 0.2, -0.2, 0.4, -0.4, 0.6, -0.6].flatMap((turn) => [-Math.PI / 2 + turn, Math.PI / 2 + turn]);

/**
 * What makes distance readable: your light over your own network, then a ring every 25%
 * of match strength, fainter the farther out it is.
 */
function drawGuides(ctx: CanvasRenderingContext2D, scale: number, font: string, angle: number, taken: Box[], words: Words) {
  const free = (x: number, y: number, half: number) =>
    !taken.some((b) => touch(b, { l: x * scale - half, r: x * scale + half, t: y * scale - 8, b: y * scale + 8 }));
  ctx.save();
  const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, NETWORK_RADIUS);
  glow.addColorStop(0, "rgba(127,212,255,0.24)");
  glow.addColorStop(1, "rgba(127,212,255,0.08)");
  ctx.beginPath();
  ctx.arc(0, 0, NETWORK_RADIUS, 0, 2 * Math.PI);
  ctx.fillStyle = glow;
  ctx.fill();
  // Its edge is drawn, so it reads as a place: the people you already know are inside.
  ctx.lineWidth = 1.5 / scale;
  ctx.strokeStyle = hexA(YOU_COLOR, 0.5);
  ctx.stroke();

  ctx.lineWidth = 1 / scale;
  GUIDE_PERCENTS.forEach((p, i) => {
    ctx.beginPath();
    ctx.arc(0, 0, matchRadius(p / 100), 0, 2 * Math.PI);
    ctx.strokeStyle = `rgba(244,248,255,${0.46 - i * 0.07})`;
    ctx.stroke();
  });

  ctx.font = `500 ${12 / scale}px ${font}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.lineWidth = 6 / scale;
  ctx.lineJoin = "round";
  ctx.strokeStyle = SPACE; // masks the ring under the label
  ctx.fillStyle = "rgba(244,248,255,0.82)";
  const tight = (matchRadius(0.75) - matchRadius(1)) * scale < 32; // small panel: fewer labels
  for (const p of GUIDE_PERCENTS) {
    if (tight && p % 50 !== 0) continue;
    const r = matchRadius(p / 100);
    const x = Math.cos(angle) * r, y = Math.sin(angle) * r;
    if (!free(x, y, 16)) continue;
    ctx.strokeText(`${p}%`, x, y);
    ctx.fillText(`${p}%`, x, y);
  }
  // The name of the disc, on its edge: at the top, or the nearest place to it where nobody is.
  // With no room for what it means, its name alone. A phone has room for neither, and says it
  // above the graph (universe-screen.tsx).
  ctx.font = `600 ${13 / scale}px ${font}`;
  for (const text of [`${words.yourNetwork}: ${words.alreadyKnow}`, words.yourNetwork]) {
    const half = (ctx.measureText(text).width * scale) / 2 + 4;
    const spot = NAME_ANGLES.map((a) => ({ x: Math.cos(a) * NETWORK_RADIUS, y: Math.sin(a) * NETWORK_RADIUS })).find((p) => free(p.x, p.y, half));
    if (!spot) continue;
    ctx.strokeText(text, spot.x, spot.y);
    ctx.fillStyle = YOU_COLOR;
    ctx.fillText(text, spot.x, spot.y);
    break;
  }
  ctx.restore();
}
