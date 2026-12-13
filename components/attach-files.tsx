"use client";

import { FileText, Paperclip, X } from "lucide-react";
import { useRef, type RefObject } from "react";
import type { Rejected } from "@/lib/attachments";
import { cn } from "@/lib/utils";
import { useT } from "./i18n";

/** Sits next to the microphone in the corner of a field. */
export function AttachButton({
  onPick,
  button,
  className,
}: {
  onPick: (files: File[]) => void;
  button: RefObject<HTMLButtonElement | null>;
  className?: string;
}) {
  const input = useRef<HTMLInputElement>(null);
  const t = useT().goal.files;
  return (
    <>
      <input
        ref={input}
        type="file"
        accept="application/pdf,.pdf"
        multiple
        hidden
        onChange={(e) => {
          onPick([...(e.target.files ?? [])]);
          e.target.value = ""; // so a file they removed can be picked again
        }}
      />
      <button
        ref={button}
        type="button"
        aria-label={t.attach}
        title={t.attach}
        onClick={() => input.current?.click()}
        className={cn(
          "grid size-9 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-foreground/12 hover:text-foreground",
          className,
        )}
      >
        <Paperclip className="size-4.5" />
      </button>
    </>
  );
}

/** Under the field: a chip per file, what happens to them, and which ones didn't fit. */
export function AttachedFiles(props: { files: File[]; rejected: Rejected | null; onRemove: (file: File) => void }) {
  const t = useT().goal.files;
  const { files, rejected } = props;
  const problems = rejected
    ? [
        rejected.type.length > 0 && t.notPdf(rejected.type.join(", ")),
        rejected.count.length > 0 && t.tooMany(rejected.count.join(", ")),
        rejected.total.length > 0 && t.overTotal(rejected.total.join(", ")),
      ].filter((p) => p !== false)
    : [];
  return (
    <>
      {files.length > 0 && (
        <div className="mt-2.5 animate-rise space-y-1.5">
          <ul className="flex flex-wrap gap-1.5">
            {files.map((f) => (
              <li
                key={`${f.name}-${f.size}-${f.lastModified}`}
                className="type-caption flex h-8 max-w-full items-center gap-1.5 rounded-full border border-border bg-foreground/8 pr-1 pl-3"
              >
                <FileText className="size-3.5 shrink-0 opacity-70" aria-hidden />
                <span className="max-w-48 truncate" title={f.name}>
                  {f.name}
                </span>
                <button
                  type="button"
                  aria-label={t.remove(f.name)}
                  onClick={() => props.onRemove(f)}
                  className="grid size-6 shrink-0 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-foreground/12 hover:text-foreground"
                >
                  <X className="size-3.5" />
                </button>
              </li>
            ))}
          </ul>
          <p className="type-caption text-muted-foreground">{t.privacy}</p>
        </div>
      )}
      {problems.length > 0 && (
        <div role="alert" className="type-caption mt-2 animate-rise space-y-1 break-words text-foreground">
          {problems.map((p) => (
            <p key={p}>{p}</p>
          ))}
        </div>
      )}
    </>
  );
}
