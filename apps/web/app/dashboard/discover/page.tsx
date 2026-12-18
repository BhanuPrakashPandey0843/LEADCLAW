import { Suspense } from "react";
import { PageHeader } from "@/components/dashboard/page-header";
import { RecentCaptures } from "./recent-captures";
import { CaptureForm } from "./capture-form";

export default function DiscoverPage() {
  return (
    <div className="space-y-10">
      <PageHeader
        eyebrow="Manual capture"
        title="Discover"
        description="Found a post asking for a developer? Paste its link and text. LeadClaw keeps the link with the lead, so you can always get back to the original."
      />

      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
        <CaptureForm />

        <section aria-labelledby="captures-heading" className="space-y-4">
          <h2 id="captures-heading" className="font-display text-2xl tracking-tight">
            Your captures
          </h2>
          <Suspense
            fallback={
              <div className="space-y-3" aria-busy="true" aria-label="Loading captures">
                <div className="h-36 animate-pulse rounded-2xl bg-muted" />
                <div className="h-36 animate-pulse rounded-2xl bg-muted" />
              </div>
            }
          >
            <RecentCaptures />
          </Suspense>
        </section>
      </div>
    </div>
  );
}
