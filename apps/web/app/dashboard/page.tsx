import Link from "next/link";
import { Suspense } from "react";
import { sendReadiness, type ReadinessItem } from "@leadclaw/core";
import { PageHeader } from "@/components/dashboard/page-header";
import { Trail } from "@/components/dashboard/trail";
import { Badge, Card, CardDescription, CardTitle } from "@/components/ui/card";
import { loadActiveProfile, loadSearchQueries } from "@/lib/data";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";

const READINESS_ORDER: readonly ReadinessItem[] = ["headline", "services", "postalAddress", "optOutFooter"];

const READINESS_LABELS: Readonly<Record<ReadinessItem, string>> = {
  headline: "A headline that says what you build",
  services: "At least one service you offer",
  postalAddress: "A postal address for outreach emails",
  optOutFooter: "An opt-out line for outreach emails",
};

const PRINCIPLES = [
  {
    title: "Code decides. The model drafts.",
    body: "Gates and scores are deterministic and explained. The model extracts and writes, but it never takes an action on its own.",
  },
  {
    title: "Nothing leaves without you.",
    body: "Every message waits for your approval, and a final send check can still stop it.",
  },
  {
    title: "Every lead keeps its receipts.",
    body: "The original post, its source link and the reason for each score stay attached to the lead.",
  },
] as const;

const EMPTY_PROFILE = { headline: "", services: [], postalAddress: "", optOutFooter: "" };

export default function DashboardPage() {
  return (
    <div className="space-y-14">
      <PageHeader
        eyebrow="Your workspace"
        title="Overview"
        description="Your profile and searches decide what LeadClaw looks for. Every lead keeps its source link, the reason for its score, and a record of what happened to it."
      />

      <section aria-labelledby="trail-heading" className="space-y-6">
        <div className="space-y-1">
          <h2 id="trail-heading" className="font-display text-2xl tracking-tight">
            The trail
          </h2>
          <p className="text-sm text-muted-foreground">
            Each lead moves left to right. Counts fill in once the first post is captured.
          </p>
        </div>
        <div className="rounded-2xl border border-border bg-surface/60 p-6 md:p-8">
          <Trail />
        </div>
      </section>

      <Suspense fallback={<StatusSkeleton />}>
        <Status />
      </Suspense>

      <Principles />
    </div>
  );
}

async function Status() {
  const supabase = await createSupabaseServerClient();
  const [profile, searches] = await Promise.all([loadActiveProfile(supabase), loadSearchQueries(supabase)]);
  const readiness = sendReadiness(profile ?? EMPTY_PROFILE);
  const activeSearches = searches.filter((search) => search.enabled).length;

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <Card>
        <div className="flex items-start justify-between gap-4">
          <CardTitle>Outreach readiness</CardTitle>
          {readiness.ready ? <Badge tone="positive">Ready</Badge> : <Badge tone="warning">Incomplete</Badge>}
        </div>
        <CardDescription className="mt-2">
          {readiness.ready
            ? `New drafts will be written from profile version ${profile?.version ?? 1}.`
            : "Outreach emails need these before they can be sent."}
        </CardDescription>

        <ul className="mt-6 space-y-3.5">
          {READINESS_ORDER.map((item) => {
            const done = !readiness.missing.includes(item);
            return (
              <li key={item} className="flex items-center gap-3 text-sm">
                <span
                  aria-hidden="true"
                  className={cn(
                    "grid size-5 shrink-0 place-items-center rounded-full border",
                    done ? "border-moss bg-moss" : "border-border bg-background",
                  )}
                >
                  {done ? <span className="size-1.5 rounded-full bg-surface" /> : null}
                </span>
                <span className={done ? "text-foreground" : "text-muted-foreground"}>{READINESS_LABELS[item]}</span>
                <span className="sr-only">{done ? "(done)" : "(missing)"}</span>
              </li>
            );
          })}
        </ul>

        <Link
          href="/dashboard/profile"
          className="mt-7 inline-block text-sm font-medium text-ember underline-offset-4 hover:underline"
        >
          {profile === null ? "Create your profile" : "Edit your profile"}
        </Link>
      </Card>

      <Card>
        <CardTitle>Searches</CardTitle>
        <div className="mt-6 flex items-end gap-3">
          <p className="font-display text-6xl leading-none tracking-tight">{activeSearches}</p>
          <p className="pb-1 text-sm text-muted-foreground">
            {searches.length === 0 ? "running" : `running of ${searches.length}`}
          </p>
        </div>
        <CardDescription className="mt-5">
          {searches.length === 0
            ? "A search tells LeadClaw which requests to look for. Start with one phrase that describes work you can take on."
            : "Paused searches stay saved and can be resumed at any time."}
        </CardDescription>
        <Link
          href="/dashboard/searches"
          className="mt-7 inline-block text-sm font-medium text-ember underline-offset-4 hover:underline"
        >
          {searches.length === 0 ? "Create a search" : "Manage searches"}
        </Link>
      </Card>
    </div>
  );
}

function StatusSkeleton() {
  return (
    <div className="grid gap-6 lg:grid-cols-2" aria-busy="true" aria-label="Loading status">
      <div className="h-72 animate-pulse rounded-2xl bg-muted" />
      <div className="h-72 animate-pulse rounded-2xl bg-muted" />
    </div>
  );
}

function Principles() {
  return (
    <section aria-labelledby="principles-heading" className="space-y-8">
      <h2 id="principles-heading" className="font-display text-2xl tracking-tight">
        How LeadClaw works
      </h2>
      <ol className="grid gap-10 md:grid-cols-3">
        {PRINCIPLES.map((item, index) => (
          <li key={item.title} className="space-y-3 border-t border-border pt-6">
            <p className="font-mono text-xs text-ember">{String(index + 1).padStart(2, "0")}</p>
            <p className="font-display text-xl leading-snug">{item.title}</p>
            <p className="text-sm leading-relaxed text-muted-foreground">{item.body}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}
