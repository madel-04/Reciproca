"use client";

// The frame for the account pages (log in, sign up, profile): the still of the galaxy behind,
// the wordmark back home on the left, the page language on the right.
import Link from "next/link";
import { Wordmark } from "../brand";
import { useDocumentLang, useT } from "../i18n";
import { LanguageMenu } from "../language-menu";

export function AccountShell({ children, wide = false }: { children: React.ReactNode; wide?: boolean }) {
  useDocumentLang();
  const t = useT();
  return (
    <div className="relative flex min-h-dvh flex-col">
      {/* The same sky as the app, still: these pages don't need the live galaxy. */}
      <div aria-hidden className="fixed inset-0 -z-10 bg-background bg-[url('/space/galaxy.webp')] bg-cover bg-center opacity-70" />
      <div aria-hidden className="fixed inset-0 -z-10 bg-linear-to-b from-background/40 via-background/70 to-background" />
      <header className="flex h-(--header-height) items-center justify-between px-4 md:px-8">
        <Link href="/" aria-label={t.account.page.back} className="rounded-full">
          <Wordmark />
        </Link>
        <LanguageMenu heading={t.header.language} label={t.header.languageLabel} globe className="h-10 px-3" />
      </header>
      <main className={`mx-auto w-full flex-1 animate-rise px-4 pt-6 pb-16 md:pt-10 ${wide ? "max-w-3xl" : "max-w-md"}`}>{children}</main>
    </div>
  );
}

/** A labelled form field with its hint and error, wired up for screen readers (see fieldAria). */
export function Field(props: { id: string; label: string; hint?: string; error?: string; children: React.ReactNode }) {
  return (
    <div className="grid gap-1.5">
      <label htmlFor={props.id} className="type-label text-muted-foreground">
        {props.label}
      </label>
      {props.children}
      {props.hint && !props.error && (
        <p id={`${props.id}-hint`} className="type-caption text-muted-foreground">
          {props.hint}
        </p>
      )}
      {props.error && (
        <p id={`${props.id}-error`} role="alert" className="type-caption text-destructive">
          {props.error}
        </p>
      )}
    </div>
  );
}

/** id, name and aria props for the input inside a <Field> with the same id. */
export const fieldAria = (id: string, hint?: string, error?: string) => ({
  id,
  name: id,
  "aria-invalid": error ? true : undefined,
  "aria-describedby": [hint && !error && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(" ") || undefined,
});
