"use client";

// The CV on the profile: attach a PDF, replace it, download it, remove it. It saves at once
// (through /profile/cv), apart from the profile's own Save button. A new CV is then read with
// Claude (/profile/cv/fields) and what it says goes into the profile, through `onRead`.
import { useRef, useState } from "react";
import { Download, FileText, Loader2, Paperclip, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { MAX_CV_BYTES, MAX_CV_MB, type CvErrorCode, type CvInfo } from "@/lib/accounts/cv";
import type { CvFields } from "@/lib/accounts/fill";
import { useT } from "../i18n";
import { useSiteLang } from "../site-language";

const isCvError = (c: unknown): c is CvErrorCode => c === "cvMissing" || c === "cvNotPdf" || c === "cvTooBig";

function formatSize(bytes: number, lang: string) {
  const fmt = new Intl.NumberFormat(lang, { maximumFractionDigits: 1 });
  return bytes >= 1024 * 1024 ? `${fmt.format(bytes / 1024 / 1024)} MB` : `${fmt.format(Math.max(1, Math.round(bytes / 1024)))} KB`;
}

/** What reading the CV did to the profile: how many fields it filled, or that it couldn't read it. */
type ReadResult = { filled: number } | "failed";

export function CvSection({ initial, onRead }: { initial: CvInfo | null; onRead: (fields: CvFields) => number }) {
  const t = useT().account;
  const lang = useSiteLang();
  const input = useRef<HTMLInputElement>(null);
  const [cv, setCv] = useState(initial);
  const [busy, setBusy] = useState<"upload" | "remove" | null>(null);
  const [error, setError] = useState<CvErrorCode | "server" | null>(null);
  const [reading, setReading] = useState(false);
  const [read, setRead] = useState<ReadResult | null>(null);

  async function readIt() {
    setReading(true);
    try {
      const res = await fetch("/profile/cv/fields", { method: "POST" });
      const data = (await res.json().catch(() => ({}))) as { fields?: CvFields };
      setRead(res.ok && data.fields ? { filled: onRead(data.fields) } : "failed");
    } catch {
      setRead("failed");
    } finally {
      setReading(false);
    }
  }

  async function send(method: "POST" | "DELETE", body?: FormData) {
    setError(null);
    setRead(null);
    setBusy(method === "POST" ? "upload" : "remove");
    try {
      const res = await fetch("/profile/cv", { method, body });
      const data = (await res.json().catch(() => ({}))) as { cv?: CvInfo | null; code?: unknown };
      if (res.ok && "cv" in data) {
        setCv(data.cv ?? null);
        if (method === "POST" && data.cv) void readIt();
      }
      else setError(isCvError(data.code) ? data.code : "server");
    } catch {
      setError("server");
    } finally {
      setBusy(null);
    }
  }

  function upload(file: File | undefined) {
    if (!file) return;
    // The server checks again (and looks inside the file); this only saves sending a file that's too big.
    if (file.size > MAX_CV_BYTES) return setError("cvTooBig");
    const form = new FormData();
    form.set("cv", file);
    void send("POST", form);
  }

  const date = cv ? new Intl.DateTimeFormat(lang, { dateStyle: "medium" }).format(cv.uploadedAt) : "";

  return (
    <section aria-labelledby="cv-title" className="glass relative mt-6 p-6">
      <h2 id="cv-title" className="type-card">{t.cv.title}</h2>
      <p className="type-caption mt-1 text-muted-foreground">
        {t.cv.intro} {t.cv.limit(MAX_CV_MB)}
      </p>

      <input
        ref={input}
        type="file"
        accept="application/pdf,.pdf"
        hidden
        onChange={(e) => {
          upload(e.target.files?.[0]);
          e.target.value = ""; // so the same file can be picked again
        }}
      />

      <div className="mt-4 flex flex-wrap items-center gap-3">
        {cv ? (
          <>
            <div className="glass-cell flex min-w-0 flex-1 items-center gap-3 rounded-xl px-4 py-3">
              <FileText className="size-5 shrink-0 text-primary" aria-hidden />
              <div className="min-w-0">
                <p className="type-body truncate font-medium">{cv.fileName}</p>
                <p className="type-caption text-muted-foreground">
                  {formatSize(cv.size, lang)} · {t.cv.uploaded(date)}
                </p>
              </div>
            </div>
            <Button nativeButton={false} variant="outline" className="h-11 gap-2 px-5" render={<a href="/profile/cv" download />}>
              <Download className="size-4" aria-hidden /> {t.cv.download}
            </Button>
            <Button type="button" variant="outline" className="h-11 gap-2 px-5" disabled={!!busy || reading} onClick={() => input.current?.click()}>
              <Paperclip className="size-4" aria-hidden /> {busy === "upload" ? t.cv.uploading : t.cv.replace}
            </Button>
            <Button type="button" variant="ghost" className="h-11 gap-2 px-4 text-muted-foreground" disabled={!!busy || reading} onClick={() => send("DELETE")}>
              <Trash2 className="size-4" aria-hidden /> {busy === "remove" ? t.cv.removing : t.cv.remove}
            </Button>
          </>
        ) : (
          <>
            <p className="type-body flex-1 text-muted-foreground">{t.cv.none}</p>
            <Button type="button" variant="outline" className="h-11 gap-2 px-5" disabled={!!busy} onClick={() => input.current?.click()}>
              <Paperclip className="size-4" aria-hidden /> {busy === "upload" ? t.cv.uploading : t.cv.upload}
            </Button>
          </>
        )}
      </div>

      <p role="status" className="type-body mt-3 empty:hidden">
        {reading ? (
          <span className="flex items-center gap-2 text-muted-foreground">
            <Loader2 className="size-4 animate-spin" aria-hidden /> {t.cv.reading}
          </span>
        ) : read === "failed" ? (
          <span className="text-muted-foreground">{t.cv.readFailed}</span>
        ) : read ? (
          <span className="text-primary">{read.filled ? t.cv.filled(read.filled) : t.cv.nothingNew}</span>
        ) : null}
      </p>

      {error && (
        <p role="alert" className="type-body mt-3 text-destructive">
          {t.errors[error]}
        </p>
      )}
    </section>
  );
}
