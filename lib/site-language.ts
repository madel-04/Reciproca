// The one language the person picks for the page: drafts are written in it, and voice input listens in it.
// Pure, so both the server (prompts) and the browser (menus) can use it. Store: components/site-language.ts.
import { VOICE_LANGS, type VoiceLang } from "./dictation";

/** Two-letter codes, as the survey's idioma_respuesta uses them. */
export type SiteLang = "es" | "ca" | "en" | "it" | "fr" | "pt";

const ENGLISH_NAME: Record<SiteLang, string> = {
  es: "Spanish",
  ca: "Catalan",
  en: "English",
  it: "Italian",
  fr: "French",
  pt: "Portuguese",
};

export const SITE_LANGS = Object.keys(ENGLISH_NAME) as SiteLang[];

export const isSiteLang = (v: unknown): v is SiteLang => typeof v === "string" && SITE_LANGS.includes(v as SiteLang);

/** The language's name in English, for prompts: "Write in Catalan." */
export const writeIn = (lang: SiteLang) => ENGLISH_NAME[lang];

/** The recogniser locale for a page language, and back. */
export const voiceLangFor = (lang: SiteLang): VoiceLang => VOICE_LANGS.find((l) => l.code.startsWith(`${lang}-`))!.code;
export const siteLangOf = (voice: VoiceLang): SiteLang => voice.slice(0, 2) as SiteLang;
