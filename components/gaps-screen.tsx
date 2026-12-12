"use client";

import { ArrowRight, Check, DoorOpen, Eye, Lightbulb, Pencil, Plus, UserPen, Users, Wrench, type LucideIcon } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { LoadingSteps } from "./loading-steps";
import { applyGapEdits, isOwnGap, MAX_GAP_TITLE, newOwnGapId, type GapEdits } from "@/lib/gap-edits";
import { splitOverlooked } from "@/lib/overlooked";
import { cn } from "@/lib/utils";
import type { Messages } from "@/lib/i18n";
import type { Gap, GapType, GapsResponse } from "@/lib/types";
import { useT, useTr } from "./i18n";

const ICONS: Record<GapType, LucideIcon> = { people: Users, knowledge: Lightbulb, visibility: Eye, access: DoorOpen, skill: Wrench };

function typeOf(g: Gap, t: Messages["gaps"]): { label: string; Icon: LucideIcon } {
  if (isOwnGap(g.id)) return { label: t.own, Icon: UserPen };
  const type = ICONS[g.type] ? g.type : "people";
  return { label: t.types[type], Icon: ICONS[type] };
}

/** Skeletons shown at first: the most gaps Claude gives (MAX_GAPS in lib/engine.ts, which is server-only). */
const EXPECTED_GAPS = 4;

/** Shared by the gaps and their loading state, so nothing jumps when they arrive. */
const CARD = "glass-cell flex w-full flex-col items-start p-5 short:p-4 shorter:p-3";

export function GapsScreen(props: {
  goal: string;
  /** While loading, the gaps that have arrived so far. */
  data: GapsResponse | null;
  loading: boolean;
  /** What to say while the gaps load (lib/loading-copy.ts). */
  loadingSteps?: string[];
  edits: GapEdits;
  /** Called as they type, so what's written always counts; null takes the change back. */
  onEdit: (id: string, title: string | null) => void;
  selected: Set<string>;
  onToggle: (id: string) => void;
  onNext: () => void;
}) {
  const { data, loading } = props;
  const t = useT().gaps;
  const tr = useTr();
  /** Claude's words are translated; a gap they wrote or reworded stays as they wrote it. */
  const titleOf = (g: Gap) => (isOwnGap(g.id) || props.edits[g.id] != null ? g.title : tr(g.title));
  /** The gap being written, and its edit before that, to go back to on Cancel. */
  const [editing, setEditing] = useState<{ id: string; before: string | null } | null>(null);
  /** Where the keyboard goes when the editor closes: that gap's edit button, or "add". */
  const [returnTo, setReturnTo] = useState<string | null>(null);

  const all = data ? applyGapEdits(data.gaps, props.edits) : [];
  const shown = all.filter((g) => g.title || g.id === editing?.id); // an added gap left blank disappears
  const total = shown.filter((g) => g.title).length;
  const chosen = shown.filter((g) => g.title && props.selected.has(g.id)).length;
  /** Skeletons still waiting for their gap. */
  const pending = loading ? Math.max(0, EXPECTED_GAPS - (data?.gaps.length ?? 0)) : 0;
  const adding = !!editing && isOwnGap(editing.id);

  const addGap = () => {
    const id = newOwnGapId();
    props.onEdit(id, "");
    props.onToggle(id);
    setEditing({ id, before: null });
  };
  const closeEditor = (g: Gap, title: string | null) => {
    if (!title?.trim()) props.onEdit(g.id, null);
    else props.onEdit(g.id, title);
    setReturnTo(isOwnGap(g.id) && !title?.trim() ? "add" : g.id);
    setEditing(null);
  };

  const overlooked = data?.overlooked ? splitOverlooked(data.overlooked) : null;

  return (
    <section className="mx-auto flex w-full max-w-[83rem] flex-1 flex-col justify-center gap-5 px-4 py-5 short:gap-4 short:py-4 shorter:gap-3 shorter:py-2.5 lg:px-6">
      <div className="space-y-2 short:space-y-1 lg:pl-2">
        <h1 className="type-screen">{t.title}</h1>
        {/* They wrote this a moment ago: a reminder is enough. */}
        <p className="type-caption max-w-[46rem] truncate text-muted-foreground" title={props.goal}>
          {t.forGoal(props.goal)}
        </p>
        {loading && props.loadingSteps?.length ? <LoadingSteps steps={props.loadingSteps} className="text-foreground/80" /> : null}
      </div>

      <div className="grid items-end gap-4 lg:grid-cols-[minmax(0,1fr)_20rem] xl:grid-cols-[minmax(0,1fr)_22rem]">
        {/* Read at a glance: the titles alone say what's missing, the reason is there for whoever wants it. */}
        <div className="relative z-10 grid gap-3 shorter:gap-2 sm:grid-cols-2">
          {shown.map((g, i) => {
            const on = props.selected.has(g.id);
            const { label, Icon } = typeOf(g, t);
            return (
              <div key={g.id} style={{ "--i": i } as React.CSSProperties} className="relative flex animate-rise sm:last:odd:col-span-2">
                {editing?.id === g.id ? (
                  <GapEditor
                    label={label}
                    Icon={Icon}
                    value={props.edits[g.id] ?? titleOf(g)}
                    own={isOwnGap(g.id)}
                    isNew={isOwnGap(g.id) && editing.before === null}
                    onChange={(title) => props.onEdit(g.id, title)}
                    onDone={() => closeEditor(g, props.edits[g.id] ?? null)}
                    onCancel={() => closeEditor(g, editing.before)}
                    onRemove={() => closeEditor(g, null)}
                  />
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => props.onToggle(g.id)}
                      aria-pressed={on}
                      className={cn(CARD, "group text-left")}
                    >
                      <span className="flex w-full items-center justify-between">
                        <span className={cn("type-label flex items-center gap-2 text-primary transition-opacity", !on && "opacity-60")}>
                          <Icon className="size-4" /> {label}
                        </span>
                        <span
                          className={cn(
                            "flex size-8 items-center justify-center rounded-full border transition-colors duration-200 short:size-7",
                            on
                              ? "border-transparent bg-primary text-primary-foreground"
                              : "border-foreground/30 text-muted-foreground group-hover:border-foreground group-hover:text-foreground",
                          )}
                        >
                          {on ? <Check className="size-4" strokeWidth={2.75} /> : <Plus className="size-4" />}
                        </span>
                      </span>
                      <span className={cn("transition-opacity duration-200", !on && "opacity-60")}>
                        <span className="type-lead mt-2.5 block wrap-anywhere short:mt-1.5">{titleOf(g)}</span>
                        {g.why && <span className="type-caption mt-2 block text-pretty text-muted-foreground short:mt-1.5">{tr(g.why)}</span>}
                      </span>
                    </button>
                    {/* Beside the card's button, not inside it. Only for gaps that count: a dropped one has nothing to reword. */}
                    {on && (
                      <button
                        type="button"
                        autoFocus={returnTo === g.id}
                        onClick={() => setEditing({ id: g.id, before: props.edits[g.id] ?? null })}
                        aria-label={t.editGap(titleOf(g))}
                        title={t.edit}
                        className="absolute top-5 right-15 flex size-8 items-center justify-center rounded-full text-muted-foreground transition-colors duration-200 hover:bg-foreground/10 hover:text-foreground short:top-4 short:right-13 short:size-7 shorter:top-3 shorter:right-12"
                      >
                        <Pencil className="size-4" />
                      </button>
                    )}
                  </>
                )}
              </div>
            );
          })}
          {Array.from({ length: pending }).map((_, i) => (
            <div key={i} className={CARD}>
              <div className="flex w-full items-center justify-between">
                <Skeleton className="h-3.5 w-24" />
                <Skeleton className="size-8 rounded-full" />
              </div>
              <Skeleton className="mt-3.5 h-5 w-11/12" />
              <Skeleton className="mt-2 h-5 w-3/5" />
              <Skeleton className="mt-4 h-3 w-full" />
              <Skeleton className="mt-2 mb-1 h-3 w-4/5" />
            </div>
          ))}
          {/* While they write a new one, its card takes this place. */}
          {!adding && (
            <button
              type="button"
              autoFocus={returnTo === "add"}
              disabled={loading || !data}
              onClick={addGap}
              style={{ "--i": shown.length + pending } as React.CSSProperties}
              className="glass-cell type-body flex animate-rise items-center justify-center gap-2 border-dashed! px-5 py-3.5 text-muted-foreground hover:text-foreground disabled:opacity-50 short:py-2.5 shorter:py-2 sm:last:odd:col-span-2"
            >
              <Plus className="size-4" /> {t.add}
            </button>
          )}
        </div>

        {/* Everything after "which gaps?": what they may have overlooked, and the way on. */}
        {/* It sticks to the bottom of the window, so the button is there before they scroll. */}
        {/* No card: it sits on the sky, with a soft shade so the galaxy doesn't cross the text. */}
        <div className="relative space-y-5 before:absolute before:-inset-x-4 before:-inset-y-8 before:-z-10 before:rounded-[3rem] before:bg-background/80 before:blur-2xl max-lg:mt-2 lg:before:-inset-x-6 short:space-y-4 lg:sticky lg:bottom-4 lg:pl-4">
          {overlooked && (
            <div style={{ "--i": total } as React.CSSProperties} className="animate-rise border-b border-border pb-5 short:pb-4">
              {/* Who or what is translated on its own, so it can keep its large type. */}
              <p className={overlooked.what ? "type-lead" : "type-body"}>
                {overlooked.what ? t.overlooking : tr(overlooked.lead)}
                {overlooked.what && <span className="text-primary">{tr(overlooked.what)}</span>}
                {overlooked.mark}
              </p>
              {overlooked.rest && <p className="type-caption mt-2 text-pretty text-muted-foreground">{tr(overlooked.rest)}</p>}
            </div>
          )}
          <p className="flex items-baseline gap-2" aria-live="polite">
            {data ? (
              <>
                <span className="text-4xl font-semibold tracking-[-0.05em] tabular-nums">{chosen}</span>
                <span className="type-body text-muted-foreground">
                  {loading ? t.stillLooking(chosen) : chosen === 0 ? t.pickOne : t.ofTotal(total)}
                </span>
              </>
            ) : (
              <span className="type-body text-muted-foreground">{t.comparing}</span>
            )}
          </p>
          <Button size="xl" className="w-full" disabled={loading || !data || chosen === 0} onClick={props.onNext}>
            {t.next} <ArrowRight className="transition-transform group-hover/button:translate-x-0.5" />
          </Button>
        </div>
      </div>
    </section>
  );
}

/** A gap's card while its title is being written. Enter keeps it, Escape takes it back. */
function GapEditor(props: {
  label: string;
  Icon: LucideIcon;
  value: string;
  own: boolean;
  isNew: boolean;
  onChange: (title: string) => void;
  onDone: () => void;
  onCancel: () => void;
  onRemove: () => void;
}) {
  const t = useT().gaps;
  return (
    <form
      className={CARD}
      onSubmit={(e) => {
        e.preventDefault();
        props.onDone();
      }}
      onKeyDown={(e) => {
        if (e.key === "Escape" && !e.nativeEvent.isComposing) props.onCancel();
      }}
    >
      <span className="type-label flex min-h-8 items-center gap-2 text-primary short:min-h-7">
        <props.Icon className="size-4" /> {props.label}
      </span>
      <span className="field mt-2 w-full short:mt-1">
        <textarea
          autoFocus
          aria-label={props.isNew ? t.ownGap : t.gap}
          value={props.value}
          maxLength={MAX_GAP_TITLE}
          onFocus={(e) => e.target.setSelectionRange(e.target.value.length, e.target.value.length)}
          onChange={(e) => props.onChange(e.target.value.replace(/\s*\n\s*/g, " "))}
          // It wraps, but it stays a title: Enter is done.
          onKeyDown={(e) => {
            if (e.key !== "Enter" || e.nativeEvent.isComposing) return;
            e.preventDefault();
            e.currentTarget.form?.requestSubmit();
          }}
          placeholder={t.placeholder}
          className="max-h-[3lh] min-h-[1lh]"
        />
      </span>
      <span className="mt-3 flex w-full items-center gap-2 short:mt-2">
        <Button type="submit" size="lg" className="px-4">
          {props.isNew ? t.addGap : t.done}
        </Button>
        <Button type="button" variant="ghost" size="lg" className="px-4" onClick={props.onCancel}>
          {t.cancel}
        </Button>
        {props.own && !props.isNew && (
          <Button type="button" variant="ghost" size="lg" className="ml-auto px-4" onClick={props.onRemove}>
            {t.remove}
          </Button>
        )}
      </span>
    </form>
  );
}
