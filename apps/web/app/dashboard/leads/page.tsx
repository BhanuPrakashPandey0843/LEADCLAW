import Link from "next/link";
import { Suspense } from "react";
import { PageHeader } from "@/components/dashboard/page-header";
import { Badge, Card, CardDescription, CardTitle } from "@/components/ui/card";
import { LocalTime } from "@/components/ui/local-time";
import { describeLink } from "@/lib/format";
import { loadQualifiedLeads, type LeadRow } from "@/lib/leads";
import { ENGAGEMENT_LABELS, STATUS_LABELS, statusTone, TIER_LABELS } from "@/lib/lead-labels";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export default function LeadsPage() {
  return (
    <div className="space-y-10">
      <PageHeader
        eyebrow="Pipeline"
        title="Qualified leads"
        description="Posts that passed scoring, highest score first. A post appears here only after it has been scored."
      />
      <Suspense
        fallback={<div className="h-72 animate-pulse rounded-2xl bg-muted" aria-busy="true" aria-label="Loading leads" />}
      >
        <LeadList />
      </Suspense>
    </div>
  );
}

async function LeadList() {
  const supabase = await createSupabaseServerClient();
  const leads = await loadQualifiedLeads(supabase);

  if (leads.length === 0) {
    return (
      <Card className="space-y-3">
        <CardTitle>No qualified leads yet</CardTitle>
        <CardDescription>
          Captured posts wait for scoring first. Once a post scores well, it appears here with the reasons behind its
          score.{" "}
          <Link href="/dashboard/discover" className="font-medium text-ember underline-offset-4 hover:underline">
            Capture a post
          </Link>{" "}
          to get started.
        </CardDescription>
      </Card>
    );
  }

  return (
    <div className="overflow-x-auto rounded-2xl border border-border bg-surface">
      <table className="w-full min-w-[40rem] text-left text-sm">
        <caption className="sr-only">Qualified leads, highest score first</caption>
        <thead className="border-b border-border text-xs uppercase tracking-wider text-muted-foreground">
          <tr>
            <th scope="col" className="px-4 py-3 font-medium">Score</th>
            <th scope="col" className="px-4 py-3 font-medium">Status</th>
            <th scope="col" className="px-4 py-3 font-medium">Source</th>
            <th scope="col" className="px-4 py-3 font-medium">Type</th>
            <th scope="col" className="px-4 py-3 font-medium">Found</th>
            <th scope="col" className="px-4 py-3">
              <span className="sr-only">Open</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {leads.map((lead) => (
            <LeadRowView key={lead.id} lead={lead} />
          ))}
        </tbody>
      </table>
    </div>
  );
}

function LeadRowView({ lead }: { readonly lead: LeadRow }) {
  const link = describeLink(lead.sourceUrl);
  return (
    <tr className="border-b border-border last:border-0 hover:bg-muted/50">
      <td className="px-4 py-3 align-top">
        {lead.currentScore === null ? (
          <span className="font-mono text-muted-foreground">
            —<span className="sr-only"> not scored</span>
          </span>
        ) : (
          <span className="font-mono text-base">
            {lead.currentScore}
            {lead.currentTier ? (
              <span className="ml-2 text-xs text-muted-foreground">{TIER_LABELS[lead.currentTier] ?? lead.currentTier}</span>
            ) : null}
          </span>
        )}
      </td>
      <td className="px-4 py-3 align-top">
        <Badge tone={statusTone(lead.status)}>{STATUS_LABELS[lead.status]}</Badge>
      </td>
      <td className="max-w-[16rem] px-4 py-3 align-top">
        <p className="truncate">{link.host}</p>
      </td>
      <td className="px-4 py-3 align-top text-muted-foreground">{ENGAGEMENT_LABELS[lead.engagementType] ?? "Not stated"}</td>
      <td className="whitespace-nowrap px-4 py-3 align-top text-muted-foreground">
        <LocalTime iso={lead.discoveredAt} />
      </td>
      <td className="px-4 py-3 text-right align-top">
        <Link href={`/dashboard/leads/${lead.id}`} className="font-medium text-ember underline-offset-4 hover:underline">
          Open
        </Link>
      </td>
    </tr>
  );
}
