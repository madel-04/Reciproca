// Lets the Universe graph direct the galaxy behind it, so that one becomes the other: the graph
// says where its centre is, which stars have become people, and when the rest can fade.
// components/space-backdrop.tsx owns the worker that draws the galaxy and connects it here.

export type FromGraph =
  /** Look straight down on the disc, with its centre here and this radius. Window pixels. */
  | { type: "aim"; x: number; y: number; radius: number }
  /** These people are on the graph now, so the galaxy stops drawing them. */
  | { type: "hide"; people: number[] }
  /** How much of the galaxy is left, from 0 to 1. It gets there little by little. */
  | { type: "fade"; to: number };

let send: ((message: FromGraph) => void) | null = null;
let zeroAt: number | null = null;

export const galaxyStage = {
  connect(listener: (message: FromGraph) => void) {
    send = listener;
    return () => {
      send = null;
      zeroAt = null;
    };
  },
  /** When the galaxy's clock was at 0 (Date.now()), or null if there is no moving galaxy on screen. */
  setClock(at: number | null) {
    zeroAt = at;
  },
  /** What the galaxy's clock says now; null if there is no moving galaxy to turn into the graph. */
  seconds: () => (zeroAt === null ? null : (Date.now() - zeroAt) / 1000),
  tell: (message: FromGraph) => send?.(message),
};
