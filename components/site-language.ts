"use client";

// The page's language: the browser's own until they pick one in the header, then that one,
// remembered between visits.
import { useSyncExternalStore } from "react";
import { browserLang, isSiteLang, type SiteLang } from "@/lib/site-language";

const KEY = "site-lang";

let current: SiteLang | null = null;
const listeners = new Set<() => void>();

function read(): SiteLang {
  if (current) return current;
  try {
    const saved = localStorage.getItem(KEY);
    if (isSiteLang(saved)) return (current = saved);
  } catch {} // storage can be blocked; the browser's own language will do
  // Not the microphone's old setting ("voice-lang"): that was what it listened for, not the page.
  return (current = browserLang(navigator.languages?.length ? navigator.languages : [navigator.language]));
}

export function setSiteLang(next: SiteLang) {
  current = next;
  try {
    localStorage.setItem(KEY, next);
  } catch {}
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  // Another tab changed it.
  const onStorage = (e: StorageEvent) => {
    if (e.key === KEY && isSiteLang(e.newValue)) {
      current = e.newValue;
      listener();
    }
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

/** English on the server and on the first render, so the page hydrates the same everywhere; then theirs. */
export function useSiteLang(): SiteLang {
  return useSyncExternalStore(subscribe, read, () => "en");
}
