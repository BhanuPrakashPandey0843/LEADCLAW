import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function DashboardNotFound() {
  return (
    <div className="rise mx-auto max-w-md space-y-5 py-16 text-center">
      <p className="font-mono text-xs uppercase tracking-[0.2em] text-ember">Not found</p>
      <h1 className="font-display text-3xl tracking-tight">Nothing lives at this address</h1>
      <p className="text-sm leading-relaxed text-muted-foreground">
        The link may be out of date or mistyped. Leads from other workspaces also show as not found.
      </p>
      <div className="pt-2">
        <Button asChild>
          <Link href="/dashboard">Back to Overview</Link>
        </Button>
      </div>
    </div>
  );
}
