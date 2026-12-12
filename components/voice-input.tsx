"use client";

import { Menu } from "@base-ui/react/menu";
import { Check, ChevronDown, Mic, Square } from "lucide-react";
import { useEffect, useRef, useState, useSyncExternalStore, type RefObject } from "react";
import { closestLang, dictate, langName, recogniserClass, VOICE_LANGS, type Dictation, type VoiceLang } from "@/lib/dictation";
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

/**
 * The recogniser has to be told which language to expect (it can't detect it), so the choice
 * stays, but small: "ES ▾" beside the microphone, opening a menu of the languages by their own names.
 */
export function VoiceLanguageMenu({ voice, className }: { voice: Voice; className?: string }) {
  if (!voice.supported) return null;
  const current = VOICE_LANGS.find((l) => l.code === voice.lang) ?? VOICE_LANGS[0];
  return (
    <Menu.Root>
      <Menu.Trigger
        aria-label={`Voice input language: ${langName(voice.lang)}`}
        title={`Voice input language: ${langName(voice.lang)}`}
        className={cn(
          "type-caption flex h-9 items-center gap-0.5 rounded-full px-2 font-medium text-muted-foreground transition-colors outline-none hover:bg-foreground/12 hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 data-popup-open:bg-foreground/14 data-popup-open:text-foreground",
          className,
        )}
      >
        <span aria-hidden>{current.short}</span>
        <ChevronDown className="size-3 opacity-70" aria-hidden />
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Positioner side="bottom" align="end" sideOffset={6} className="z-50">
          <Menu.Popup className="glass min-w-40 rounded-2xl! p-1.5 outline-none transition-[opacity,transform] duration-150 data-ending-style:scale-95 data-ending-style:opacity-0 data-starting-style:scale-95 data-starting-style:opacity-0">
            <p className="type-caption px-3 pt-1 pb-1 text-muted-foreground">Speak in</p>
            <Menu.RadioGroup value={voice.lang} onValueChange={(v: VoiceLang) => voice.pickLang(v)}>
              {VOICE_LANGS.map((l) => (
                <Menu.RadioItem
                  key={l.code}
                  value={l.code}
                  lang={l.code}
                  closeOnClick
                  className="grid cursor-default grid-cols-[1.25rem_1fr] items-center gap-x-1.5 rounded-xl px-3 py-1.5 text-sm outline-none select-none data-highlighted:bg-foreground/10"
                >
                  <Menu.RadioItemIndicator>
                    <Check className="size-4" strokeWidth={2.5} aria-hidden />
                  </Menu.RadioItemIndicator>
                  <span className="col-start-2">{l.name}</span>
                </Menu.RadioItem>
              ))}
            </Menu.RadioGroup>
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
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
