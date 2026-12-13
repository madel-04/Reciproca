// Browser-side fetch helpers for the API routes.
import { isFileErrorCode, type FileErrorCode } from "./attachments";
import type { SiteLang } from "./site-language";
import type { DemoBundle, Gap, GapsResponse, Lens, MatchesResponse } from "./types";

/** Open the app with ?fresh=1 to make every API call skip the server cache (lib/cache.ts). */
const fresh = () => typeof window !== "undefined" && new URLSearchParams(window.location.search).has("fresh");

/** The server turned down the attached files; `code` says why, for the page to say in its language. */
export class FilesError extends Error {
  constructor(
    message: string,
    readonly code: FileErrorCode,
  ) {
    super(message);
  }
}
const toError = (message: string, code: unknown) => (isFileErrorCode(code) ? new FilesError(message, code) : new Error(message));

async function send(url: string, body: unknown): Promise<Response> {
  try {
    return await fetch(fresh() ? `${url}?fresh=1` : url, {
      method: "POST",
      // A form sets its own content type.
      ...(body instanceof FormData ? { body } : { headers: { "content-type": "application/json" }, body: JSON.stringify(body) }),
    });
  } catch {
    // The browser only says "Failed to fetch".
    throw new Error("Can't reach the server. Check your connection.");
  }
}

async function post<T>(url: string, body: unknown): Promise<T> {
  const res = await send(url, body);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error ?? `Request failed (${res.status})`);
  return data as T;
}

/** One line of the /api/gaps stream. */
export type GapsEvent =
  | { type: "gap"; gap: Gap }
  | { type: "done"; value: GapsResponse; cache?: string }
  | { type: "error"; error: string; status?: number; code?: string };

/**
 * Read the /api/gaps stream (newline-delimited JSON): `onGap` gets each gap as it arrives,
 * and the promise resolves with the full answer from the "done" line.
 */
export async function readGapsStream(res: Response, onGap?: (gap: Gap) => void): Promise<GapsResponse> {
  if (!res.body) throw new Error("Empty response from /api/gaps");
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  const handle = (line: string): GapsResponse | undefined => {
    if (!line.trim()) return undefined;
    const event = JSON.parse(line) as GapsEvent;
    if (event.type === "gap") onGap?.(event.gap);
    else if (event.type === "error") throw toError(event.error, event.code);
    else if (event.type === "done") return event.value;
    return undefined;
  };
  for (;;) {
    const { value, done } = await reader.read();
    buffer += decoder.decode(value, { stream: !done });
    const lines = buffer.split("\n");
    buffer = lines.pop() ?? "";
    for (const line of lines) {
      const result = handle(line);
      if (result) return result;
    }
    if (done) {
      const result = handle(buffer);
      if (result) return result;
      throw new Error("The gaps stream ended before the answer was complete");
    }
  }
}

export const api = {
  /** The gaps; pass `onGap` to get each one as soon as it is written (#18). `files`: PDFs they attached. */
  gaps: async (
    { files = [], ...body }: { goal: string; have: string; personaId?: string | null; files?: File[] },
    onGap?: (gap: Gap) => void,
  ): Promise<GapsResponse> => {
    let payload: object = body;
    if (files.length) {
      const form = new FormData();
      form.set("goal", body.goal);
      form.set("have", body.have);
      if (body.personaId) form.set("personaId", body.personaId);
      files.forEach((f) => form.append("files", f));
      payload = form;
    }
    const res = await send("/api/gaps", payload);
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      // Vercel's own "too large" answer isn't JSON.
      const code = data.code ?? (files.length && res.status === 413 ? "files-total" : undefined);
      throw toError(data.error ?? `Request failed (${res.status})`, code);
    }
    return readGapsStream(res, onGap);
  },
  /** `have`: what they wrote about themselves; on their own profile, where "Why they might reply" comes from. */
  matches: (body: { goal: string; gaps: Gap[]; lens: Lens; personaId?: string | null; have?: string }) =>
    post<MatchesResponse>("/api/matches", body),
  intro: (body: {
    personaId?: string | null;
    matchId: string;
    via?: string | null;
    /** Rewrite `previous` about half as long. */
    shorter?: boolean;
    /** Rewrite `previous` with this change, in the user's own words. */
    instruction?: string;
    /** The draft on screen, with any edits made by hand. */
    previous?: string;
    /** Earlier changes they typed for this draft, and the sentences they wrote by hand: a rewrite keeps them. */
    asked?: string[];
    handWritten?: string[];
    /** "reconnect": a no-ask message to a dormant contact (matchId is that contact). */
    mode?: "intro" | "reconnect";
    /** The language to write in: the page's at first, then the draft's own (lib/draft-history.ts). */
    lang?: SiteLang;
    /** Intro through a go-between the user has just reconnected with. */
    afterReconnect?: boolean;
  }) =>
    post<{ message: string }>("/api/intro", body),
  /** The draft in another language, hand edits and all. Throws if it can't be translated. */
  translateDraft: async (text: string, lang: SiteLang): Promise<string> =>
    (await post<{ texts: string[] }>("/api/localize", { lang, texts: [text], must: true })).texts[0],
  /** A precomputed demo bundle; the default persona (R001) when no id is given. */
  demo: async (personaId?: string): Promise<DemoBundle> => {
    const res = await fetch(personaId ? `/api/demo?persona=${encodeURIComponent(personaId)}` : "/api/demo");
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error ?? "Demo data not found (data/demo/)");
    return data as DemoBundle;
  },
};
