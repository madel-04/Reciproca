"use client";

// The page in its language. useT(): the interface's own text (lib/i18n.ts). useTr(): text that
// came from Claude or the data, translated by /api/localize and kept for the rest of the visit.
import { useCallback, useEffect, useSyncExternalStore } from "react";
import { MESSAGES, type Messages } from "@/lib/i18n";
import type { SiteLang } from "@/lib/site-language";
import { useSiteLang } from "./site-language";

export function useT(): Messages {
  return MESSAGES[useSiteLang()];
}

// ---- Translated content

/** Per language: text → its translation. A text being fetched has no entry yet. */
const tables = new Map<SiteLang, Map<string, string>>();
const asked = new Map<SiteLang, Set<string>>();
const queue = new Map<SiteLang, Set<string>>();
let version = 0;
const listeners = new Set<() => void>();
let flushing: ReturnType<typeof setTimeout> | null = null;

const tableOf = (lang: SiteLang) => tables.get(lang) ?? tables.set(lang, new Map()).get(lang)!;
const notify = () => {
  version++;
  listeners.forEach((l) => l());
};

/** Same limit as /api/localize. */
const MAX_TEXTS = 300;

async function flush() {
  flushing = null;
  for (const [lang, texts] of queue) {
    queue.delete(lang);
    const all = [...texts];
    for (let i = 0; i < all.length; i += MAX_TEXTS) {
      const batch = all.slice(i, i + MAX_TEXTS);
      let out: string[] = batch;
      try {
        const res = await fetch("/api/localize", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ lang, texts: batch }),
        });
        if (res.ok) out = ((await res.json()) as { texts: string[] }).texts;
      } catch {} // shown as it is: better than nothing on screen
      const table = tableOf(lang);
      batch.forEach((t, j) => table.set(t, out[j] ?? t));
      notify();
    }
  }
}

function request(lang: SiteLang, text: string) {
  const seen = asked.get(lang) ?? asked.set(lang, new Set()).get(lang)!;
  if (seen.has(text)) return;
  seen.add(text);
  (queue.get(lang) ?? queue.set(lang, new Set()).get(lang)!).add(text);
  // Everything a screen shows in one go goes in one request.
  flushing ??= setTimeout(flush, 30);
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/**
 * `tr(text)`: the text in the page's language, or as it is until its translation arrives.
 * The interface is written in English, and so is what the server sends, so English needs nothing.
 */
export function useTr(): (text: string | null | undefined) => string {
  const lang = useSiteLang();
  const v = useSyncExternalStore(subscribe, () => version, () => 0);
  return useCallback(
    (text: string | null | undefined) => {
      if (!text || lang === "en") return text ?? "";
      const hit = tables.get(lang)?.get(text);
      if (hit !== undefined) return hit;
      request(lang, text);
      return text;
    },
    // v: a new translation arrived, so the same text may read differently now.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [lang, v],
  );
}

/** For code that needs the words now, not on the next render: the texts in `lang`, as they are if that fails. */
export async function localize(texts: string[], lang: SiteLang): Promise<string[]> {
  if (lang === "en") return texts;
  const table = tableOf(lang);
  const missing = texts.filter((t) => t && !table.has(t));
  if (missing.length) {
    try {
      const res = await fetch("/api/localize", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ lang, texts: missing }),
      });
      if (res.ok) {
        const out = ((await res.json()) as { texts: string[] }).texts;
        missing.forEach((t, i) => table.set(t, out[i] ?? t));
        notify();
      }
    } catch {}
  }
  return texts.map((t) => table.get(t) ?? t);
}

/** The <html lang> follows the page's language, for screen readers and the browser's own translator. */
export function useDocumentLang() {
  const lang = useSiteLang();
  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);
}
