"use client";

// The profile: personal info, work, and what they can offer. The fields are held here (not left
// to the form) so "Fill in" can write them all at once, and saving doesn't reset what's on screen.
import { useActionState, useRef, useState, useTransition } from "react";
import { LogOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { logout, personaProfile, updateProfile, type ProfileState } from "@/lib/accounts/actions";
import type { ProfileField, ProfileInput } from "@/lib/accounts/validation";
import { useT, useTr } from "../i18n";
import type { CvInfo } from "@/lib/accounts/cv";
import { mergeCvFields, type CvFields, type ProfileValues } from "@/lib/accounts/fill";
import { AccountShell, Field, fieldAria } from "./account-shell";
import { ChangePassword } from "./change-password";
import { CvSection } from "./cv-section";

type Values = ProfileValues;

const toValues = (p: ProfileInput): Values => ({
  name: p.name,
  headline: p.headline,
  city: p.city,
  sector: p.sector,
  about: p.about,
  skills: p.skills.join("\n"),
  canHelpWith: p.canHelpWith.join("\n"),
  goals: p.goals.join("\n"),
  linkedin: p.linkedin,
  personaId: p.personaId,
});

const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join("") || "?";

export function ProfileForm(props: {
  email: string;
  profile: ProfileInput;
  personas: { id: string; label: string }[];
  cv: CvInfo | null;
}) {
  const t = useT().account;
  const tr = useTr();
  const [values, setValues] = useState<Values>(() => toValues(props.profile));
  // The same values, for handlers that finish later (reading a CV takes a few seconds): they
  // must build on what's on screen by then, not on what was there when they started.
  const latest = useRef<Values | null>(null);
  const update = (next: Values) => {
    latest.current = next;
    setValues(next);
  };
  const current = () => latest.current ?? values;
  const [state, action, saving] = useActionState<ProfileState, FormData>(updateProfile, {});
  const [pick, setPick] = useState(props.profile.personaId);
  const [filling, startFill] = useTransition();
  const [, startSave] = useTransition();
  // "Saved" shows after a save until they change something again.
  const [edited, setEdited] = useState(false);
  const saved = !!state.savedAt && !edited && !saving;

  const set = (field: ProfileField) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    update({ ...current(), [field]: e.target.value });
    setEdited(true);
  };
  const e = state.errors ?? {};
  const err = (f: ProfileField) => (e[f] ? t.errors[e[f]!] : undefined);
  const linked = props.personas.find((p) => p.id === values.personaId);

  function fill() {
    if (!pick) return;
    startFill(async () => {
      const p = await personaProfile(pick);
      if (p) {
        update(toValues(p));
        setEdited(true);
      }
    });
  }

  /** A CV was read: fill what's empty, add to the lists, and save. Returns how many fields changed. */
  function fromCv(fields: CvFields): number {
    const merged = mergeCvFields(current(), fields);
    if (!merged.filled.length) return 0;
    update(merged.values);
    const data = new FormData();
    for (const [k, v] of Object.entries(merged.values)) data.set(k, v);
    setEdited(false);
    startSave(() => action(data));
    return merged.filled.length;
  }

  const text = (f: ProfileField, label: string, opts: { placeholder?: string; autoComplete?: string; type?: string } = {}) => (
    <Field id={f} label={label} error={err(f)}>
      <Input {...fieldAria(f, undefined, err(f))} value={values[f]} onChange={set(f)} className="h-11" {...opts} />
    </Field>
  );
  const area = (f: ProfileField, label: string, hint?: string, placeholder?: string) => (
    <Field id={f} label={label} hint={hint} error={err(f)}>
      <Textarea {...fieldAria(f, hint, err(f))} value={values[f]} onChange={set(f)} placeholder={placeholder} className="min-h-24" />
    </Field>
  );

  return (
    <AccountShell wide>
      <div className="flex flex-wrap items-center gap-5">
        <div aria-hidden className="grid size-16 shrink-0 place-items-center rounded-full bg-primary/20 text-xl font-semibold text-primary ring-1 ring-primary/40">
          {initials(values.name)}
        </div>
        <div className="min-w-0 flex-1">
          <h1 className="type-screen">{t.page.title}</h1>
          <p className="type-body mt-1 text-muted-foreground">{props.email}</p>
        </div>
        <div className="flex flex-wrap items-center justify-end gap-3">
          <ChangePassword />
          <form action={logout}>
            <Button type="submit" variant="outline" className="h-10 gap-2 px-5">
              <LogOut className="size-4" aria-hidden /> {t.page.logOut}
            </Button>
          </form>
        </div>
      </div>
      <p className="type-body mt-4 text-muted-foreground">{t.page.intro}</p>

      {/* Fill in from a dataset person: the same people as "Start as a real person". */}
      <section aria-labelledby="fill-title" className="glass relative mt-8 p-6">
        <h2 id="fill-title" className="type-card">{t.page.fillFrom}</h2>
        <p className="type-caption mt-1 text-muted-foreground">{t.page.fillHint}</p>
        <div className="mt-4 flex flex-wrap gap-3">
          <label htmlFor="persona-pick" className="sr-only">{t.page.choose}</label>
          <select
            id="persona-pick"
            value={pick}
            onChange={(ev) => setPick(ev.target.value)}
            className="h-11 min-w-0 flex-1 rounded-lg border border-input bg-input/30 px-3 text-base outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 md:text-sm"
          >
            <option value="">{t.page.choose}</option>
            {props.personas.map((p) => {
              // "Sergio T. · audiovisual producer → fiction, Madrid": the name stays, the rest in the page's language.
              const [name, ...about] = p.label.split(" · ");
              return (
                <option key={p.id} value={p.id}>
                  {about.length ? `${name} · ${tr(about.join(" · "))}` : name}
                </option>
              );
            })}
          </select>
          <Button type="button" variant="outline" className="h-11 px-6" disabled={!pick || filling} onClick={fill}>
            {filling ? t.page.filling : t.page.fill}
          </Button>
        </div>
        {linked && <p className="type-caption mt-3 text-primary">{t.page.linkedTo(linked.label.split(" · ")[0]!)}</p>}
      </section>

      {/* Saves on its own, so it sits outside the profile form and its Save button. */}
      <CvSection initial={props.cv} onRead={fromCv} />

      <form
        noValidate
        onSubmit={(ev) => {
          ev.preventDefault();
          const data = new FormData(ev.currentTarget);
          setEdited(false);
          startSave(() => action(data));
        }}
        className="mt-6 grid gap-6"
      >
        <input type="hidden" name="personaId" value={values.personaId} />

        <section aria-labelledby="personal-title" className="glass relative grid gap-5 p-6 md:grid-cols-2">
          <h2 id="personal-title" className="type-card md:col-span-2">{t.page.personal}</h2>
          {text("name", t.fields.name, { autoComplete: "name" })}
          {text("city", t.fields.city, { autoComplete: "address-level2" })}
          <div className="md:col-span-2">{area("about", t.fields.about, undefined, t.fields.aboutPlaceholder)}</div>
          <div className="md:col-span-2">{text("linkedin", t.fields.linkedin, { type: "url", placeholder: "https://www.linkedin.com/in/…" })}</div>
        </section>

        <section aria-labelledby="work-title" className="glass relative grid gap-5 p-6 md:grid-cols-2">
          <h2 id="work-title" className="type-card md:col-span-2">{t.page.work}</h2>
          {text("headline", t.fields.headline, { placeholder: t.fields.headlinePlaceholder, autoComplete: "organization-title" })}
          {text("sector", t.fields.sector)}
          <div className="md:col-span-2">{area("skills", t.fields.skills, t.fields.listHint)}</div>
        </section>

        <section aria-labelledby="offer-title" className="glass relative grid gap-5 p-6 md:grid-cols-2">
          <h2 id="offer-title" className="type-card md:col-span-2">{t.page.offer}</h2>
          {area("canHelpWith", t.fields.canHelpWith, t.fields.listHint)}
          {area("goals", t.fields.goals, t.fields.listHint)}
        </section>

        {state.formError && (
          <p role="alert" className="type-body rounded-xl bg-destructive/15 px-4 py-3 text-destructive">{t.errors[state.formError]}</p>
        )}

        <div className="flex items-center justify-end gap-4">
          <p role="status" className="type-body text-primary">{saved ? t.page.saved : ""}</p>
          <Button type="submit" size="xl" disabled={saving}>{saving ? t.page.saving : t.page.save}</Button>
        </div>
      </form>
    </AccountShell>
  );
}
