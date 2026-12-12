"use client";

// The page's language, shared by every menu that shows it (header, beside each microphone) and remembered between visits.
import { useSyncExternalStore } from "react";
import { closestLang } from "@/lib/dictation";
import { isSiteLang, siteLangOf, type SiteLang } from "@/lib/site-language";

const KEY = "site-lang";
const OLD_VOICE_KEY = "voice-lang"; // before the page had one language, the microphone kept its own

let current: SiteLang | null = null;
const listeners = new Set<() => void>();

function read(): SiteLang {
  if (current) return current;
  try {
    const saved = localStorage.getItem(KEY);
    if (isSiteLang(saved)) return (current = saved);
    const voice = localStorage.getItem(OLD_VOICE_KEY);
    if (voice) return (current = siteLangOf(closestLang([voice])));
  } catch {} // storage can be blocked; the browser's own language will do
  return (current = siteLangOf(closestLang(navigator.languages)));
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

/** English on the server and on the first render, so the page hydrates the same everywhere; then the saved choice. */
export function useSiteLang(): SiteLang {
  return useSyncExternalStore(subscribe, read, () => "en");
}
