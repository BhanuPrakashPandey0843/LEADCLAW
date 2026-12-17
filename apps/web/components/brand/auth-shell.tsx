import Link from "next/link";
import type { ReactNode } from "react";
import { BrandMark, Wordmark } from "@/components/brand/brand-mark";

const PROMISES = [
  "Find people who are already asking for a developer.",
  "See the evidence behind every score.",
  "Nothing is sent without your approval.",
] as const;

interface AuthShellProps {
  readonly title: string;
  readonly summary: string;
  readonly footer: { readonly prompt: string; readonly label: string; readonly href: "/sign-in" | "/sign-up" };
  readonly children: ReactNode;
}

/** Shared frame for the signed-out screens. */
export function AuthShell({ title, summary, footer, children }: AuthShellProps) {
  return (
    <main className="grid flex-1 md:grid-cols-2">
      <aside className="hidden flex-col justify-between border-r border-border bg-surface p-12 md:flex">
        <Wordmark />
        <ul className="max-w-md space-y-8">
          {PROMISES.map((promise) => (
            <li key={promise} className="border-l-2 border-ember pl-5 font-display text-2xl leading-snug">
              {promise}
            </li>
          ))}
        </ul>
        <p className="text-xs text-muted-foreground">Built for freelance developers.</p>
      </aside>
      <section className="flex items-center justify-center px-6 py-16">
        <div className="rise w-full max-w-sm space-y-8">
          <div className="space-y-3">
            <BrandMark className="size-10 text-foreground md:hidden" />
            <h1 className="font-display text-4xl tracking-tight">{title}</h1>
            <p className="text-sm leading-relaxed text-muted-foreground">{summary}</p>
          </div>
          {children}
          <p className="text-center text-sm text-muted-foreground">
            {footer.prompt}{" "}
            <Link href={footer.href} className="font-medium text-ember underline-offset-4 hover:underline">
              {footer.label}
            </Link>
          </p>
        </div>
      </section>
    </main>
  );
}
