"use client";

// Log in and sign up: one form, two modes. The Server Action checks everything again; the
// browser's own checks (required, type=email) only save a round trip.
import Link from "next/link";
import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { login, signup, type AuthState } from "@/lib/accounts/actions";
import { useT } from "../i18n";
import { AccountShell, Field, fieldAria } from "./account-shell";

export function AuthForm({ mode, next }: { mode: "login" | "signup"; next?: string }) {
  const t = useT().account;
  const [state, action, pending] = useActionState<AuthState, FormData>(mode === "login" ? login : signup, {});
  const copy = mode === "login" ? t.login : t.signup;
  const err = (code?: keyof typeof t.errors) => (code ? t.errors[code] : undefined);
  const e = state.errors ?? {};
  const otherHref = `${mode === "login" ? "/signup" : "/login"}${next ? `?next=${encodeURIComponent(next)}` : ""}`;

  return (
    <AccountShell>
      <div className="glass relative p-7 md:p-9">
        <h1 className="type-screen">{copy.title}</h1>
        <p className="type-body mt-2 text-muted-foreground">{copy.intro}</p>

        <form action={action} noValidate className="mt-7 grid gap-5">
          {next && <input type="hidden" name="next" value={next} />}
          {mode === "signup" && (
            <Field id="name" label={t.fields.name} error={err(e.name)}>
              <Input {...fieldAria("name", undefined, err(e.name))} autoComplete="name" required defaultValue={state.values?.name} className="h-11" />
            </Field>
          )}
          <Field id="email" label={t.fields.email} error={err(e.email)}>
            <Input {...fieldAria("email", undefined, err(e.email))} type="email" autoComplete="email" required defaultValue={state.values?.email} className="h-11" />
          </Field>
          <Field id="password" label={t.fields.password} hint={mode === "signup" ? t.fields.passwordHint : undefined} error={err(e.password)}>
            <Input
              {...fieldAria("password", mode === "signup" ? t.fields.passwordHint : undefined, err(e.password))}
              type="password"
              autoComplete={mode === "login" ? "current-password" : "new-password"}
              required
              className="h-11"
            />
          </Field>

          {state.formError && (
            <p role="alert" className="type-body rounded-xl bg-destructive/15 px-4 py-3 text-destructive">
              {t.errors[state.formError]}
            </p>
          )}

          <Button type="submit" size="xl" disabled={pending} className="mt-1 w-full">
            {pending ? copy.pending : copy.submit}
          </Button>
        </form>

        <p className="type-body mt-6 text-center text-muted-foreground">
          {mode === "login" ? t.login.noAccount : t.signup.haveAccount}{" "}
          <Link href={otherHref} className="font-medium text-primary underline-offset-4 hover:underline">
            {copy.other}
          </Link>
        </p>
      </div>
    </AccountShell>
  );
}
