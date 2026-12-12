// Browser-side fetch helpers for the API routes.
import type { DemoBundle, Gap, GapsResponse, Lens, MatchesResponse } from "./types";

/** Open the app with ?fresh=1 to make every API call skip the server cache (lib/cache.ts). */
const fresh = () => typeof window !== "undefined" && new URLSearchParams(window.location.search).has("fresh");

async function post<T>(url: string, body: unknown): Promise<T> {
  const res = await fetch(fresh() ? `${url}?fresh=1` : url, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error ?? `Request failed (${res.status})`);
  return data as T;
}

export const api = {
  gaps: (body: { goal: string; have: string; personaId?: string | null }) => post<GapsResponse>("/api/gaps", body),
  matches: (body: { goal: string; gaps: Gap[]; lens: Lens; personaId?: string | null }) =>
    post<MatchesResponse>("/api/matches", body),
  intro: (body: { personaId?: string | null; matchId: string; via?: string | null; shorter?: boolean; previous?: string }) =>
    post<{ message: string }>("/api/intro", body),
  demo: async (): Promise<DemoBundle> => {
    const res = await fetch("/api/demo");
    if (!res.ok) throw new Error("Demo data not found (data/demo.json)");
    return res.json();
  },
};
