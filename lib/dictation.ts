// Speech to text with the browser's own recogniser (no API key, no backend). UI in components/voice-input.tsx.

export const VOICE_LANGS = [
  { code: "es-ES", short: "ES", name: "Español" },
  { code: "ca-ES", short: "CA", name: "Català" },
  { code: "en-US", short: "EN", name: "English" },
  { code: "it-IT", short: "IT", name: "Italiano" },
  { code: "fr-FR", short: "FR", name: "Français" },
  { code: "pt-PT", short: "PT", name: "Português" },
] as const;
export type VoiceLang = (typeof VOICE_LANGS)[number]["code"];

/** The part of the Web Speech API we use. TypeScript's DOM types leave the recogniser itself out. */
export interface Recogniser {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onstart: (() => void) | null;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
}

/** The browser's recogniser, or null where there is none (Firefox, and the server). */
export function recogniserClass(): (new () => Recogniser) | null {
  const g = globalThis as { SpeechRecognition?: new () => Recogniser; webkitSpeechRecognition?: new () => Recogniser };
  return g.SpeechRecognition ?? g.webkitSpeechRecognition ?? null;
}

/** The recogniser language closest to what the browser is set to. */
export function closestLang(preferred: readonly string[]): VoiceLang {
  for (const p of preferred) {
    const match = VOICE_LANGS.find((l) => l.code.slice(0, 2) === p.slice(0, 2).toLowerCase());
    if (match) return match.code;
  }
  return "es-ES";
}

/** How long without a word before the microphone turns itself off. */
export const QUIET_MS = 15_000;

/** The language's own name, for messages: "Español", "Français". */
export const langName = (code: string) => VOICE_LANGS.find((l) => l.code === code)?.name ?? code;

// Nothing heard, or a language the browser can't do: the language may be the problem, so say which one and where to change it.
export const nothingHeard = (lang: string) =>
  `We didn't hear anything in ${langName(lang)}. Check your microphone, or switch the language next to it.`;
const languageNotSupported = (lang: string) =>
  `This browser can't listen in ${langName(lang)}. Pick another language next to the microphone, or type instead.`;
const ERRORS: Record<string, string> = {
  "not-allowed": "Your microphone is blocked. Allow it in the browser's site settings, or type instead.",
  "service-not-allowed": "This browser doesn't allow voice input here. Type instead.",
  "audio-capture": "We can't find a microphone. Connect one, or type instead.",
  network: "We can't reach the speech service. Check your connection, or type instead.",
};
const OTHER_ERROR = "Voice input stopped working. Try again, or type instead.";
const errorMessage = (error: string, lang: string) =>
  error === "language-not-supported" ? languageNotSupported(lang) : (ERRORS[error] ?? OTHER_ERROR);

export interface Dictation {
  /** Finish politely: the last words may still arrive through onText. */
  stop(): void;
  /** Drop everything now: no more callbacks. */
  cancel(): void;
}

/**
 * Listen until stop() or a long silence, adding what is said after `text`. Browsers disagree on pauses
 * (Chrome ends the session, Edge listens for ever), so we restart theirs and time the silence ourselves.
 */
export function dictate(opts: {
  Recogniser: new () => Recogniser;
  lang: VoiceLang;
  text: string;
  /** The whole text so far. The latest words may still be revised by the next call. */
  onText: (text: string) => void;
  /** The microphone is open. */
  onListening: () => void;
  /** It has ended, with a message if something went wrong. */
  onEnd: (error: string | null) => void;
}): Dictation {
  const rec = new opts.Recogniser();
  rec.lang = opts.lang;
  rec.continuous = true;
  rec.interimResults = true;

  let base = opts.text; // what was there before this session
  let text = base;
  let heard = false;
  let stopping = false;
  let error: string | null = null;
  let quiet: ReturnType<typeof setTimeout> | undefined;

  const waitForWords = () => {
    clearTimeout(quiet);
    quiet = setTimeout(() => {
      finish(heard ? null : nothingHeard(opts.lang));
      rec.abort();
    }, QUIET_MS);
  };
  const detach = () => {
    clearTimeout(quiet);
    rec.onstart = rec.onresult = rec.onerror = rec.onend = null;
  };
  const finish = (message: string | null) => {
    detach();
    opts.onEnd(message);
  };

  rec.onstart = () => {
    if (!quiet) waitForWords(); // a restart doesn't buy more time
    opts.onListening();
  };
  rec.onresult = (e) => {
    // Every result of the session comes each time, so rebuilding the text also applies revisions.
    const spoken = Array.from(e.results, (r) => r[0].transcript.trim())
      .filter(Boolean)
      .join(" ");
    const before = text;
    text = base + (base && spoken && !/\s$/.test(base) ? " " : "") + spoken;
    if (text === before) return; // Edge also sends empty results while nobody talks
    heard = true;
    if (!stopping) waitForWords();
    opts.onText(text);
  };
  rec.onerror = (e) => {
    // A pause isn't a failure, and "aborted" means something else took over the microphone.
    if (e.error !== "no-speech") error = e.error;
  };
  rec.onend = () => {
    if (stopping || error === "aborted") return finish(null);
    const neverOpened = !quiet;
    if (error || neverOpened) return finish(errorMessage(error ?? "", opts.lang));
    base = text;
    try {
      rec.start();
    } catch {
      finish(OTHER_ERROR);
    }
  };
  rec.start();

  return {
    stop() {
      stopping = true;
      clearTimeout(quiet);
      rec.stop();
    },
    cancel() {
      detach();
      rec.abort();
    },
  };
}
