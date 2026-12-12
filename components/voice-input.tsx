"use client";

import { Mic, Square } from "lucide-react";
import { useEffect, useRef, useState, useSyncExternalStore, type RefObject } from "react";
import { closestLang, dictate, recogniserClass, VOICE_LANGS, type Dictation, type VoiceLang } from "@/lib/dictation";
import { cn } from "@/lib/utils";

const LANG_KEY = "voice-lang";

function savedLang(): VoiceLang {
  if (typeof window === "undefined") return "es-ES";
  try {
    const saved = localStorage.getItem(LANG_KEY);
    const known = VOICE_LANGS.find((l) => l.code === saved);
    if (known) return known.code;
  } catch {} // storage can be blocked; the browser's own language will do
  return closestLang(navigator.languages);
}

type Target = { field: string; text: string; onText: (text: string) => void };
export type Voice = ReturnType<typeof useVoice>;

/** One microphone for the whole form: starting on a field stops the other. */
export function useVoice() {
  // False on the server and on the first render, so the page hydrates the same everywhere.
  const supported = useSyncExternalStore(
    () => () => {},
    () => recogniserClass() !== null,
    () => false,
  );
  const [lang, setLang] = useState(savedLang);
  const [active, setActive] = useState<{ field: string; listening: boolean } | null>(null);
  const [error, setError] = useState<{ field: string; message: string } | null>(null);
  const session = useRef<Dictation | null>(null);

  /** Call when the text changes some other way: what's on screen stays, and nothing writes over it. */
  const cancel = () => {
    session.current?.cancel();
    session.current = null;
    setActive(null);
    setError(null);
  };

  const start = ({ field, text, onText }: Target, inLang = lang) => {
    cancel();
    const Recogniser = recogniserClass();
    if (!Recogniser) return;
    setActive({ field, listening: false });
    session.current = dictate({
      Recogniser,
      lang: inLang,
      text,
      onText,
      // Only if still on: the microphone can open just after a click to stop.
      onListening: () => setActive((a) => a && { ...a, listening: true }),
      onEnd: (message) => {
        session.current = null;
        setActive(null);
        if (message) setError({ field, message });
      },
    });
  };

  const stop = () => {
    session.current?.stop();
    setActive(null);
  };

  const pickLang = (next: VoiceLang) => {
    // The recogniser can't change language halfway.
    if (next !== lang && active) stop();
    setLang(next);
    try {
      localStorage.setItem(LANG_KEY, next);
    } catch {}
  };

  useEffect(
    () => () => {
      session.current?.cancel();
      session.current = null;
    },
    [],
  );

  return { supported, lang, pickLang, active, error, start, stop, cancel };
}

/** Sits in the corner of a field. Absent where the browser has no recogniser. */
export function VoiceButton(props: {
  voice: Voice;
  label: string;
  field: string;
  value: string;
  onChange: (text: string) => void;
  textarea: RefObject<HTMLTextAreaElement | null>;
  className?: string;
}) {
  const { voice, field, value, textarea } = props;
  const on = voice.active?.field === field;
  const listening = on && voice.active!.listening;

  // Keep the newest words in view in a field that scrolls.
  useEffect(() => {
    if (on) textarea.current?.scrollTo({ top: textarea.current.scrollHeight });
  }, [on, value, textarea]);

  if (!voice.supported) return null;
  return (
    <button
      type="button"
      aria-label={props.label}
      aria-pressed={on}
      title={on ? "Stop listening" : props.label}
      onClick={() => (on ? voice.stop() : voice.start({ field, text: value, onText: props.onChange }))}
      className={cn(
        "grid size-9 place-items-center rounded-full transition-colors",
        listening ? "animate-listening bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-foreground/12 hover:text-foreground",
        on && !listening && "bg-foreground/14",
        props.className,
      )}
    >
      {listening ? <Square className="size-3.5 fill-current" /> : <Mic className="size-4.5" />}
    </button>
  );
}

/** The recogniser has to be told which language to expect. */
export function VoiceLanguage({ voice, className }: { voice: Voice; className?: string }) {
  if (!voice.supported) return null;
  return (
    <div role="group" aria-label="Voice input language" className={cn("flex items-center justify-end", className)}>
      <span aria-hidden className="type-caption mr-1.5 text-muted-foreground">
        Speak in
      </span>
      {VOICE_LANGS.map((l) => (
        <button
          key={l.code}
          type="button"
          lang={l.code}
          title={l.name}
          aria-label={l.name}
          aria-pressed={voice.lang === l.code}
          onClick={() => voice.pickLang(l.code)}
          className="type-caption rounded-full px-2.5 py-1 font-medium text-muted-foreground transition-colors hover:text-foreground aria-pressed:bg-foreground/14 aria-pressed:text-foreground"
        >
          {l.short}
        </button>
      ))}
    </div>
  );
}

export function VoiceError({ voice, field }: { voice: Voice; field: string }) {
  if (voice.error?.field !== field) return null;
  return (
    <p role="alert" className="type-caption mt-2 animate-rise text-muted-foreground">
      {voice.error.message}
    </p>
  );
}
