import Link from "next/link";
import type { ReactNode } from "react";
import { Suspense } from "react";
import { Wordmark } from "@/components/brand/brand-mark";
import { DashboardNav, DashboardNavBar } from "@/components/dashboard/dashboard-nav";
import { Button } from "@/components/ui/button";
import { NAV_GROUPS } from "@/lib/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { signOut } from "./actions";

/**
 * The shell every signed-in page shares. Desktop gets a fixed rail; small screens get a
 * sticky top bar with a scrolling nav strip. Only the account block reads the session, and
 * it sits inside Suspense so the shell itself can stay static.
 */
export default function DashboardLayout({ children }: { readonly children: ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-1 flex-col md:flex-row">
      <aside className="sticky top-0 hidden h-dvh w-64 shrink-0 flex-col justify-between border-r border-border bg-background/85 px-4 py-6 backdrop-blur md:flex">
        <div className="space-y-10">
          <Link href="/dashboard" className="block px-3">
            <Wordmark />
          </Link>
          <Suspense fallback={null}>
            <DashboardNav groups={NAV_GROUPS} />
          </Suspense>
        </div>
        <div className="space-y-4">
          <ApprovalNote />
          <Suspense fallback={null}>
            <AccountSummary />
          </Suspense>
        </div>
      </aside>

      <header className="sticky top-0 z-20 border-b border-border bg-background/90 backdrop-blur md:hidden">
        <div className="flex h-14 items-center justify-between px-5">
          <Link href="/dashboard">
            <Wordmark />
          </Link>
          <Suspense fallback={null}>
            <AccountSummary compact />
          </Suspense>
        </div>
        <div className="px-5 pb-3">
          <Suspense fallback={null}>
            <DashboardNavBar groups={NAV_GROUPS} />
          </Suspense>
        </div>
      </header>

      <main className="mx-auto w-full min-w-0 max-w-6xl flex-1 px-5 py-10 md:px-10 md:py-14">{children}</main>
    </div>
  );
}

/** A standing reminder of the safety rule, visible on every page. */
function ApprovalNote() {
  return (
    <div className="rounded-xl border border-border bg-surface px-4 py-3">
      <p className="flex items-center gap-2 text-xs font-medium">
        <span aria-hidden="true" className="size-2 rounded-full bg-moss" />
        Human approval is on
      </p>
      <p className="mt-1 text-xs leading-relaxed text-muted-foreground">Nothing is sent until you approve it.</p>
    </div>
  );
}

async function AccountSummary({ compact = false }: { readonly compact?: boolean }) {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.auth.getClaims();
  const email = typeof data?.claims.email === "string" ? data.claims.email : null;

  return (
    <div className="flex min-w-0 items-center justify-between gap-2">
      {!compact && email !== null ? (
        <p className="min-w-0 truncate text-xs text-muted-foreground" title={email}>
          {email}
        </p>
      ) : null}
      <form action={signOut} className="shrink-0">
        <Button type="submit" variant="ghost" size="sm">
          Sign out
        </Button>
      </form>
    </div>
  );
}
