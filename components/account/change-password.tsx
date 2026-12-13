"use client";

// "Change password": a button that opens a small form in a dialog. After a change it closes and
// says so; the fields clear themselves (React resets a form after its action).
import { useActionState, useState } from "react";
import { KeyRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { changeMyPassword, type PasswordState } from "@/lib/accounts/actions";
import { useT } from "../i18n";
import { Field, fieldAria } from "./account-shell";

export function ChangePassword() {
  const t = useT().account;
  const [state, action, pending] = useActionState<PasswordState, FormData>(changeMyPassword, {});
  const [wantOpen, setWantOpen] = useState(false);
  // The change that had already happened when the dialog opened: a newer one closes it.
  const [seen, setSeen] = useState<number | undefined>(undefined);
  const open = wantOpen && state.changedAt === seen;
  const justChanged = !!state.changedAt && state.changedAt !== seen;

  const e = state.errors ?? {};
  const err = (code?: keyof typeof t.errors) => (code ? t.errors[code] : undefined);

  return (
    <div className="relative">
      <Button
        type="button"
        variant="outline"
        className="h-10 gap-2 px-5"
        onClick={() => {
          setSeen(state.changedAt);
          setWantOpen(true);
        }}
      >
        <KeyRound className="size-4" aria-hidden /> {t.password.button}
      </Button>
      {/* Under the button, out of the row's flow, so the header doesn't reflow. */}
      <p role="status" className="type-caption absolute top-full right-0 mt-2 whitespace-nowrap text-primary">
        {justChanged && !open ? t.password.done : ""}
      </p>

      <Dialog open={open} onOpenChange={(next) => setWantOpen(next)}>
        {/* --fill: mostly opaque, so the page behind doesn't show through the fields. */}
        <DialogContent className="glass p-7 [--fill:92%] sm:max-w-md md:p-9">
          <DialogTitle className="type-screen pr-10">{t.password.title}</DialogTitle>
          <DialogDescription className="type-body mt-2">{t.password.intro}</DialogDescription>
          <form action={action} noValidate className="mt-6 grid gap-5">
            <Field id="currentPassword" label={t.password.current} error={err(e.currentPassword)}>
              <Input {...fieldAria("currentPassword", undefined, err(e.currentPassword))} type="password" autoComplete="current-password" required className="h-11" />
            </Field>
            <Field id="newPassword" label={t.password.next} hint={t.fields.passwordHint} error={err(e.newPassword)}>
              <Input {...fieldAria("newPassword", t.fields.passwordHint, err(e.newPassword))} type="password" autoComplete="new-password" required className="h-11" />
            </Field>
            <Field id="confirmPassword" label={t.password.confirm} error={err(e.confirmPassword)}>
              <Input {...fieldAria("confirmPassword", undefined, err(e.confirmPassword))} type="password" autoComplete="new-password" required className="h-11" />
            </Field>
            {state.formError && (
              <p role="alert" className="type-body rounded-xl bg-destructive/15 px-4 py-3 text-destructive">{t.errors[state.formError]}</p>
            )}
            <Button type="submit" size="xl" disabled={pending} className="mt-1 w-full">
              {pending ? t.password.pending : t.password.submit}
            </Button>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
