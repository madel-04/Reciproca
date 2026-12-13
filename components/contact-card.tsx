"use client";

import { cn } from "@/lib/utils";
import type { CompanyDoor, Contact, Match } from "@/lib/types";
import { useT, useTr } from "./i18n";
import { CardFrame, Fact, MatchRow, PersonRow } from "./match-card";

/** Your contacts share your colour, on the graph and here. */
const TONE = "var(--primary)";

/** One of your contacts in the list, in their own group after the matches. */
export function ContactRow(props: {
  contact: Contact;
  /** They can introduce you to someone on the map. */
  leads: boolean;
  open: boolean;
  index: number;
  onOpen: () => void;
  onHover: (id: string | null) => void;
}) {
  const { contact, leads, ...row } = props;
  return (
    <PersonRow id={contact.id} tone={TONE} {...row}>
      <Who contact={contact} leads={leads} truncate />
    </PersonRow>
  );
}

/** Someone you already know: how you know them, and who or what they can lead you to. */
export function ContactCard(props: {
  contact: Contact;
  /** The matches on the map they can introduce you to, strongest first. */
  leads: Match[];
  /** The target companies they are a door into. */
  doors: CompanyDoor[];
  top: Set<string>;
  /** More matches may be on their way, so it's too soon to say they lead to nobody. */
  loading: boolean;
  onClose: () => void;
  onOpenMatch: (id: string) => void;
  onHover: (id: string | null) => void;
}) {
  const { contact: c, leads, doors } = props;
  const t = useT();
  const tr = useTr();
  const titleId = `contact-${c.id}`;
  const closeness = t.contact.closeness[c.cercania];

  return (
    <CardFrame titleId={titleId} tone={TONE} onClose={props.onClose} who={<Who contact={c} leads={leads.length > 0} titleId={titleId} />}>
      <dl className="grid grid-cols-[3fr_2fr] gap-x-4">
        {c.label && (
          <Fact label={t.contact.known}>
            <span className="inline-block first-letter:uppercase">{tr(c.label)}</span>
          </Fact>
        )}
        {closeness && <Fact label={t.contact.howClose}>{closeness}</Fact>}
      </dl>
      {leads.length > 0 ? (
        <section aria-labelledby={`${titleId}-leads`}>
          <h3 id={`${titleId}-leads`} className="type-label border-t border-border pt-2 text-muted-foreground">
            {t.contact.leadsTo}
          </h3>
          <ul className="-mx-3 mt-1">
            {leads.map((m, i) => (
              <MatchRow
                key={m.id}
                match={m}
                index={i}
                top={props.top.has(m.id)}
                open={false}
                onOpen={() => props.onOpenMatch(m.id)}
                onHover={props.onHover}
              />
            ))}
          </ul>
        </section>
      ) : (
        !props.loading && <p className="type-body text-foreground/90">{t.contact.leadsNowhere}</p>
      )}
      {doors.length > 0 && (
        <section aria-labelledby={`${titleId}-doors`}>
          <h3 id={`${titleId}-doors`} className="type-label border-t border-border pt-2 text-muted-foreground">
            {t.universe.doors}
          </h3>
          <ul className="mt-1 space-y-1.5">
            {doors.map((d) => (
              <li key={d.companyId + d.insider.id}>
                <span className="type-body block leading-snug font-semibold">{tr(d.companyName)}</span>
                <span className="type-caption block text-muted-foreground">
                  {d.insider.id === c.id
                    ? d.insider.current
                      ? t.contact.worksThere
                      : t.contact.workedThere
                    : `${t.universe.through(d.insider.name)}${d.insider.current ? "" : t.universe.usedToWork}`}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </CardFrame>
  );
}

/** Their light, name and role. The same in the list and on their card. */
function Who({ contact: c, leads, titleId, truncate }: { contact: Contact; leads: boolean; titleId?: string; truncate?: boolean }) {
  const tr = useTr();
  return (
    <>
      <Light size={truncate ? 22 : 30} leads={leads} />
      <span className="min-w-0 flex-1">
        <span id={titleId} className={cn("type-card block", truncate && "truncate")}>
          {c.name}
        </span>
        <span className={cn("type-caption block font-normal text-muted-foreground", truncate && "truncate")}>{tr(c.role)}</span>
      </span>
    </>
  );
}

/** The small light they are on the graph, with a ring if they can introduce you to someone. */
function Light({ size, leads }: { size: number; leads: boolean }) {
  return (
    <span
      aria-hidden
      className={cn("mx-0.5 block shrink-0 rounded-full", leads && "border-[1.5px] border-(--tone)/90")}
      style={{
        width: size,
        height: size,
        background: "radial-gradient(circle, var(--foreground) 0 16%, color-mix(in srgb, var(--tone) 50%, transparent) 32%, transparent 68%)",
      }}
    />
  );
}
