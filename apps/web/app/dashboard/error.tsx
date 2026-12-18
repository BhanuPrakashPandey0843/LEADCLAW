"use client";

import Link from "next/link";
import { useEffect } from "react";
import { Button } from "@/components/ui/button";

/**
 * Shown when a dashboard page fails to load. The wording is deliberately general: the detail
 * stays out of the screen and goes to the browser console for support.
 */
export default function DashboardError({
  error,
  reset,
}: {
  readonly error: Error & { digest?: string };
  readonly reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div role="alert" className="rise mx-auto max-w-md space-y-5 py-16 text-center">
      <p className="font-mono text-xs uppercase tracking-[0.2em] text-ember">Something went wrong</p>
      <h1 className="font-display text-3xl tracking-tight">This page could not load</h1>
      <p className="text-sm leading-relaxed text-muted-foreground">
        Try again. If it keeps happening, sign out and sign back in.
      </p>
      <div className="flex flex-wrap justify-center gap-3 pt-2">
        <Button onClick={reset}>Try again</Button>
        <Button variant="outline" asChild>
          <Link href="/dashboard">Back to Overview</Link>
        </Button>
      </div>
    </div>
  );
}
