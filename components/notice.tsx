import { cn } from "@/lib/utils";

/** Inline message for empty and error states. `action` is usually the way out. */
export function Notice(props: {
  tone?: "neutral" | "error";
  title: string;
  children?: React.ReactNode;
  action?: { label: string; onClick: () => void };
}) {
  const error = props.tone === "error";
  return (
    <div
      role={error ? "alert" : "status"}
      className={cn(
        "flex animate-rise flex-wrap items-center justify-between gap-x-4 gap-y-2 rounded-[1.25rem] border px-4 py-3",
        error ? "border-destructive/45 bg-[color-mix(in_srgb,var(--destructive)_12%,var(--background))]" : "border-border bg-foreground/5",
      )}
    >
      <div className="min-w-0 flex-1 basis-56">
        <p className="type-body font-medium">{props.title}</p>
        {props.children && <div className="type-caption mt-0.5 text-muted-foreground">{props.children}</div>}
      </div>
      {props.action && (
        <button
          type="button"
          onClick={props.action.onClick}
          className="type-caption font-medium text-foreground underline decoration-foreground/40 underline-offset-4 hover:decoration-foreground"
        >
          {props.action.label}
        </button>
      )}
    </div>
  );
}
