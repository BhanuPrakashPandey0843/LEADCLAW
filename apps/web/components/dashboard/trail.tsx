import { cn } from "@/lib/utils";

const STAGES = [
  { label: "Discovered", note: "Posts your searches find" },
  { label: "Qualified", note: "Real, paid, freelance work" },
  { label: "Drafted", note: "Written from your profile" },
  { label: "Approved", note: "You said yes" },
  { label: "Sent", note: "Only after approval" },
  { label: "Won", note: "Signed work" },
] as const;

/**
 * The lead pipeline drawn as a trail. Counts show a dash until the first post is captured,
 * so an empty workspace reads as empty rather than broken. The ember node marks where a
 * lead begins.
 */
export function Trail() {
  return (
    <ol aria-label="Lead pipeline" className="grid grid-cols-2 gap-x-6 gap-y-10 md:grid-cols-6">
      {STAGES.map((stage, index) => {
        const isStart = index === 0;
        const isEnd = index === STAGES.length - 1;
        return (
          <li key={stage.label} className="rise flex flex-col gap-4" style={{ animationDelay: `${index * 90}ms` }}>
            <div className="flex items-center">
              <span
                aria-hidden="true"
                className={cn(
                  "size-3.5 shrink-0 rounded-full border-2",
                  isStart ? "border-ember bg-ember-soft" : "border-border bg-surface",
                )}
              />
              {isEnd ? null : <span aria-hidden="true" className="ml-2 hidden h-px flex-1 bg-border md:block" />}
            </div>
            <div className="space-y-1">
              <p className="font-display text-xl leading-tight tracking-tight">{stage.label}</p>
              <p className="font-mono text-2xl text-muted-foreground">
                —<span className="sr-only"> none yet</span>
              </p>
              <p className="text-xs leading-relaxed text-muted-foreground">{stage.note}</p>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
