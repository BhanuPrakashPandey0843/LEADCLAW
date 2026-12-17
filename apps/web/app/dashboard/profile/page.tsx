import { Suspense } from "react";
import { PageHeader } from "@/components/dashboard/page-header";
import { loadActiveProfile } from "@/lib/data";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { ProfileForm } from "./profile-form";

export default function ProfilePage() {
  return (
    <div className="space-y-10">
      <PageHeader
        eyebrow="Profile settings"
        title="Profile"
        description="Everything LeadClaw may say about you comes from this page. Each save creates a new version, and older drafts keep pointing at the version they were written from."
      />
      <Suspense fallback={<div className="h-96 animate-pulse rounded-2xl bg-muted" aria-busy="true" aria-label="Loading profile" />}>
        <ProfileEditor />
      </Suspense>
    </div>
  );
}

async function ProfileEditor() {
  const supabase = await createSupabaseServerClient();
  const profile = await loadActiveProfile(supabase);
  return <ProfileForm profile={profile} />;
}
