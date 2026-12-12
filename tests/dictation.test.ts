import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { closestLang, dictate, nothingHeard, QUIET_MS, type Recogniser } from "@/lib/dictation";

/** Stands in for the browser: the test says what it hears. */
class FakeRecogniser implements Recogniser {
  static last: FakeRecogniser;
  lang = "";
  continuous = false;
  interimResults = false;
  onstart: Recogniser["onstart"] = null;
  onresult: Recogniser["onresult"] = null;
  onerror: Recogniser["onerror"] = null;
  onend: Recogniser["onend"] = null;
  start = vi.fn();
  stop = vi.fn();
  abort = vi.fn();
  constructor() {
    FakeRecogniser.last = this;
  }
  hear(...phrases: string[]) {
    this.onresult?.({ results: phrases.map((transcript) => [{ transcript }]) });
  }
  fail(error: string) {
    this.onerror?.({ error });
    this.onend?.();
  }
}

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

function listen(text = "") {
  const onText = vi.fn();
  const onEnd = vi.fn();
  const dictation = dictate({ Recogniser: FakeRecogniser, lang: "ca-ES", text, onText, onListening: vi.fn(), onEnd });
  FakeRecogniser.last.onstart?.();
  return { dictation, rec: FakeRecogniser.last, onText, onEnd };
}

describe("dictate", () => {
  it("listens in the chosen language and shows words live, revising them as it goes", () => {
    const { rec, onText } = listen();
    expect(rec).toMatchObject({ lang: "ca-ES", continuous: true, interimResults: true });
    rec.hear("vull");
    rec.hear("vull ensenyar", " a València");
    expect(onText.mock.calls).toEqual([["vull"], ["vull ensenyar a València"]]);
  });

  it("adds to the text already there, with one space between", () => {
    for (const before of ["I am a nurse.", "I am a nurse. "]) {
      const { rec, onText } = listen(before);
      rec.hear(" I want to teach");
      expect(onText).toHaveBeenLastCalledWith("I am a nurse. I want to teach");
    }
  });

  it("gives back the original text when a first guess turns out to be noise", () => {
    const { rec, onText } = listen("I am a nurse.");
    rec.hear("uh");
    rec.hear("");
    expect(onText).toHaveBeenLastCalledWith("I am a nurse.");
  });

  it("keeps listening when the browser ends a session on its own, without losing words", () => {
    const { rec, onText, onEnd } = listen();
    rec.hear("first part");
    rec.fail("no-speech");
    expect(rec.start).toHaveBeenCalledTimes(2);
    expect(onEnd).not.toHaveBeenCalled();
    rec.hear("second part");
    expect(onText).toHaveBeenLastCalledWith("first part second part");
  });

  it("turns off after a long silence, and only complains if it never heard anything", () => {
    const talked = listen();
    vi.advanceTimersByTime(QUIET_MS - 1);
    talked.rec.hear("that's all");
    vi.advanceTimersByTime(QUIET_MS - 1);
    expect(talked.onEnd).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(talked.onEnd.mock.calls).toEqual([[null]]);
    expect(talked.rec.abort).toHaveBeenCalled();

    // Chrome ends the silent session and is restarted; Edge keeps sending empty results.
    const silent = listen();
    vi.advanceTimersByTime(QUIET_MS / 2);
    silent.rec.fail("no-speech");
    silent.rec.onstart?.();
    silent.rec.hear("", "");
    vi.advanceTimersByTime(QUIET_MS / 2);
    expect(silent.onEnd.mock.calls).toEqual([[expect.stringContaining("didn't hear")]]);
  });

  it("takes the last words after stop, then ends", () => {
    const { dictation, rec, onText, onEnd } = listen();
    rec.hear("almost");
    dictation.stop();
    rec.hear("almost done");
    rec.onend?.();
    expect(onText).toHaveBeenLastCalledWith("almost done");
    expect(onEnd.mock.calls).toEqual([[null]]);
    expect(rec.start).toHaveBeenCalledTimes(1);
  });

  it("writes nothing after cancel", () => {
    const { dictation, rec, onText, onEnd } = listen();
    dictation.cancel();
    vi.advanceTimersByTime(QUIET_MS);
    rec.hear("late words");
    rec.onend?.();
    expect(rec.abort).toHaveBeenCalled();
    expect(onText).not.toHaveBeenCalled();
    expect(onEnd).not.toHaveBeenCalled();
  });

  it("explains a blocked microphone and a lost connection", () => {
    const blocked = listen();
    blocked.rec.fail("not-allowed");
    expect(blocked.onEnd).toHaveBeenCalledWith(expect.stringContaining("blocked"));

    const offline = listen();
    offline.rec.hear("some words");
    offline.rec.fail("network");
    expect(offline.onEnd).toHaveBeenCalledWith(expect.stringContaining("connection"));
    expect(offline.rec.start).toHaveBeenCalledTimes(1);
  });
});

describe("closestLang", () => {
  it("follows the browser's languages in order, and falls back to Spanish", () => {
    expect(closestLang(["de-DE", "ca", "es-ES"])).toBe("ca-ES");
    expect(closestLang(["en-GB"])).toBe("en-US");
    expect(closestLang(["de"])).toBe("es-ES");
  });

  it("starts in Italian, French or Portuguese when the browser is set to one of them", () => {
    expect(closestLang(["it"])).toBe("it-IT");
    expect(closestLang(["fr-CA", "en"])).toBe("fr-FR");
    expect(closestLang(["pt-BR"])).toBe("pt-PT");
  });
});

describe("messages that point at the language", () => {
  it("names the language and suggests switching when nothing is heard", () => {
    const { onEnd } = listen();
    vi.advanceTimersByTime(QUIET_MS);
    expect(onEnd).toHaveBeenCalledWith(nothingHeard("ca-ES"));
    expect(nothingHeard("fr-FR")).toBe(
      "We didn't hear anything in Français. Check your microphone, or change the page's language at the top right.",
    );
  });

  it("names the language and suggests another when the browser can't listen in it", () => {
    const { rec, onEnd } = listen();
    rec.fail("language-not-supported");
    rec.onend?.();
    expect(onEnd).toHaveBeenCalledWith(
      "This browser can't listen in Català. Pick another page language at the top right, or type instead.",
    );
  });

  it("leaves other errors alone: switching language wouldn't help", () => {
    const { rec, onEnd } = listen();
    rec.fail("not-allowed");
    rec.onend?.();
    expect(onEnd.mock.calls[0][0]).not.toMatch(/language/);
  });
});
