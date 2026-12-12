"use client";

import { Mic, Square } from "lucide-react";
import { useEffect, useRef, useState, useSyncExternalStore, type RefObject } from "react";
import { dictate, recogniserClass, type Dictation, type VoiceLang } from "@/lib/dictation";
import { voiceLangFor } from "@/lib/site-language";
import { cn } from "@/lib/utils";
import { useT } from "./i18n";
import { useSiteLang } from "./site-language";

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
  // The page's language (components/site-language.ts), chosen in the header.
  const lang: VoiceLang = voiceLangFor(useSiteLang());
  const messages = useT().voice;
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

  const start = ({ field, text, onText }: Target) => {
    cancel();
    const Recogniser = recogniserClass();
    if (!Recogniser) return;
    setActive({ field, listening: false });
    session.current = dictate({
      Recogniser,
      lang,
      messages,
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

  // The recogniser can't change language halfway, so a new page language ends what was being said.
  useEffect(() => () => session.current?.stop(), [lang]);

  useEffect(
    () => () => {
      session.current?.cancel();
      session.current = null;
    },
    [],
  );

  return { supported, active, error, start, stop, cancel };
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
  const t = useT().voice;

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
      title={on ? t.stop : props.label}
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

export function VoiceError({ voice, field }: { voice: Voice; field: string }) {
  if (voice.error?.field !== field) return null;
  return (
    <p role="alert" className="type-caption mt-2 animate-rise text-muted-foreground">
      {voice.error.message}
    </p>
  );
}
