import Link from "next/link";
import { Badge, Card, CardDescription } from "@/components/ui/card";
import { LocalTime } from "@/components/ui/local-time";
import { describeLink } from "@/lib/format";
import { loadRecentCaptures, type CaptureRow } from "@/lib/leads";
import { STATUS_LABELS, statusTone } from "@/lib/lead-labels";
import { createSupabaseServerClient } from "@/lib/supabase/server";

/** The member's newest captures. Each shows its link, its status, and a way to open the lead. */
export async function RecentCaptures() {
  const supabase = await createSupabaseServerClient();
  const captures = await loadRecentCaptures(supabase);

  if (captures.length === 0) {
    return (
      <Card className="space-y-2">
        <p className="font-display text-xl tracking-tight">No captures yet</p>
        <CardDescription>
          Paste the first post on the left. It will appear here with its link and its status.
        </CardDescription>
      </Card>
    );
  }

  return (
    <ul className="space-y-3">
      {captures.map((capture) => (
        <li key={capture.id}>
          <CaptureItem capture={capture} />
        </li>
      ))}
    </ul>
  );
}

function CaptureItem({ capture }: { readonly capture: CaptureRow }) {
  const link = describeLink(capture.sourceUrl);
  return (
    <Card className="p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 space-y-0.5">
          <p className="truncate text-sm font-medium">{link.host}</p>
          <p className="truncate font-mono text-xs text-muted-foreground" title={capture.sourceUrl}>
            {link.path || "/"}
          </p>
        </div>
        {capture.status === null ? (
          <Badge>Lead missing</Badge>
        ) : (
          <Badge tone={statusTone(capture.status)}>{STATUS_LABELS[capture.status]}</Badge>
        )}
      </div>

      <p className="mt-3 text-sm leading-relaxed">{capture.preview}</p>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-xs text-muted-foreground">
        <span>
          {capture.authorHandle ? `By ${capture.authorHandle}` : "No author given"}
          {" · "}
          <LocalTime iso={capture.discoveredAt} />
        </span>
        {capture.leadId ? (
          <Link
            href={`/dashboard/leads/${capture.leadId}`}
            className="font-medium text-ember underline-offset-4 hover:underline"
          >
            Open lead
          </Link>
        ) : null}
      </div>
    </Card>
  );
}
