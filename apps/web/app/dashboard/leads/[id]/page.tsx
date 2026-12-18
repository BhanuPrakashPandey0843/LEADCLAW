import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { z } from "zod";
import { PageHeader } from "@/components/dashboard/page-header";
import { Badge, Card, CardDescription, CardTitle } from "@/components/ui/card";
import { LocalTime } from "@/components/ui/local-time";
import { describeLink } from "@/lib/format";
import { loadLeadDetail, type LeadDetail } from "@/lib/leads";
import {
  AI_STATUS_LABELS,
  ENGAGEMENT_LABELS,
  EVENT_LABELS,
  STATUS_LABELS,
  statusTone,
  TIER_LABELS,
} from "@/lib/lead-labels";
import { createSupabaseServerClient } from "@/lib/supabase/server";

interface LeadPageProps {
  readonly params: Promise<{ readonly id: string }>;
}

export default function LeadPage({ params }: LeadPageProps) {
  return (
    <Suspense fallback={<LeadSkeleton />}>
      <LeadView params={params} />
    </Suspense>
  );
}

async function LeadView({ params }: LeadPageProps) {
  const { id } = await params;
  // A malformed or unknown id, and a lead that belongs to another workspace, all look the same.
  if (!z.uuid().safeParse(id).success) notFound();

  const supabase = await createSupabaseServerClient();
  const detail = await loadLeadDetail(supabase, id);
  if (detail === null) notFound();

  return <LeadContent detail={detail} />;
}

function LeadContent({ detail }: { readonly detail: LeadDetail }) {
  const { lead, posts, events } = detail;
  const origin = describeLink(lead.sourceUrl);
  const primary = posts[0];

  return (
    <div className="space-y-10">
      <PageHeader
        eyebrow="Lead"
        title={`From ${origin.host}`}
        description={`${STATUS_LABELS[lead.status]}. ${lead.status === "discovered" ? "It is waiting for scoring, and nothing is sent without your approval." : "The score and the history are below."}`}
      />

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <div className="space-y-6">
          <Card className="space-y-5">
            <CardTitle>The post</CardTitle>
            {primary ? (
              <>
                <dl className="grid gap-4 text-sm sm:grid-cols-2">
                  <div>
                    <dt className="text-muted-foreground">Author</dt>
                    <dd>{primary.authorHandle ?? "Not given"}</dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">Captured</dt>
                    <dd>
                      <LocalTime iso={primary.discoveredAt} />
                    </dd>
                  </div>
                </dl>
                <p className="whitespace-pre-wrap break-words rounded-xl border border-border bg-background p-4 text-sm leading-relaxed">
                  {primary.content}
                </p>
              </>
            ) : (
              <CardDescription>No post text is attached to this lead.</CardDescription>
            )}
            <a
              href={lead.sourceUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-block text-sm font-medium text-ember underline-offset-4 hover:underline"
            >
              Open the original post
            </a>
          </Card>

          {posts.length > 1 ? (
            <Card className="space-y-4">
              <CardTitle>Links to this lead</CardTitle>
              <CardDescription>The same text was found at more than one link. Each link is kept here.</CardDescription>
              <ul className="space-y-2 text-sm">
                {posts.map((post) => (
                  <li key={post.id} className="truncate font-mono text-xs text-muted-foreground" title={post.sourceUrl}>
                    {post.sourceUrl}
                  </li>
                ))}
              </ul>
            </Card>
          ) : null}
        </div>

        <div className="space-y-6">
          <Card className="space-y-4">
            <CardTitle>Status</CardTitle>
            <div className="flex flex-wrap gap-2">
              <Badge tone={statusTone(lead.status)}>{STATUS_LABELS[lead.status]}</Badge>
              <Badge>{AI_STATUS_LABELS[lead.aiStatus] ?? lead.aiStatus}</Badge>
              <Badge>{ENGAGEMENT_LABELS[lead.engagementType] ?? "Not stated"}</Badge>
            </div>
            {lead.requiredSkills.length > 0 ? (
              <CardDescription>Skills asked for: {lead.requiredSkills.join(", ")}</CardDescription>
            ) : null}
          </Card>

          <Card className="space-y-3">
            <CardTitle>Score</CardTitle>
            {lead.currentScore === null ? (
              <CardDescription>
                Not scored yet. The score and the reasons behind it appear here once scoring has run.
              </CardDescription>
            ) : (
              <p className="font-display text-5xl leading-none tracking-tight">
                {lead.currentScore}
                <span className="ml-2 font-mono text-sm text-muted-foreground">
                  of 100 · {TIER_LABELS[lead.currentTier ?? ""] ?? "Unranked"}
                </span>
              </p>
            )}
          </Card>

          <Card className="space-y-4">
            <CardTitle>History</CardTitle>
            {events.length === 0 ? (
              <CardDescription>Nothing has happened to this lead yet.</CardDescription>
            ) : (
              <ol className="space-y-3 text-sm">
                {events.map((event, index) => (
                  <li key={`${event.at}-${index}`} className="flex flex-col gap-0.5 border-l border-border pl-4">
                    <span>{EVENT_LABELS[event.action] ?? event.action}</span>
                    <span className="text-xs text-muted-foreground">
                      <LocalTime iso={event.at} />
                    </span>
                  </li>
                ))}
              </ol>
            )}
          </Card>

          <Link href="/dashboard/discover" className="inline-block text-sm text-muted-foreground underline-offset-4 hover:underline">
            Back to captures
          </Link>
        </div>
      </div>
    </div>
  );
}

function LeadSkeleton() {
  return (
    <div className="space-y-10" aria-busy="true" aria-label="Loading lead">
      <div className="h-24 animate-pulse rounded-2xl bg-muted" />
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <div className="h-96 animate-pulse rounded-2xl bg-muted" />
        <div className="h-96 animate-pulse rounded-2xl bg-muted" />
      </div>
    </div>
  );
}
