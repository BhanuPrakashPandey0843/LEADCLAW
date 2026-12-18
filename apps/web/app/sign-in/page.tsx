import { Suspense } from "react";
import { BrandMark } from "@/components/brand/brand-mark";
import { SignInForm } from "./sign-in-form";

/** Plain-language notices for the errors the callback can send back. */
const NOTICES: Readonly<Record<string, string>> = {
  "link-expired": "That sign-in link has expired or was already used. Request a new one below.",
  "missing-code": "Open the link from your email to sign in.",
  setup: "We could not prepare your workspace. Try signing in again.",
};

interface SignInPageProps {
  readonly searchParams: Promise<{ error?: string }>;
}

export default function SignInPage({ searchParams }: SignInPageProps) {
  return (
    <main className="flex flex-1 items-center justify-center px-6 py-16">
      <div className="rise w-full max-w-sm space-y-10">
        <div className="space-y-4 text-center">
          <BrandMark className="mx-auto size-12 text-foreground" />
          <h1 className="font-display text-4xl tracking-tight">Sign in to LeadClaw</h1>
          <p className="text-sm leading-relaxed text-muted-foreground">
            We email you a one-time code. There is no password to remember.
          </p>
        </div>
        <Suspense fallback={null}>
          <Notice searchParams={searchParams} />
        </Suspense>
        <div className="rounded-2xl border border-border bg-surface p-6 shadow-xs">
          <SignInForm />
        </div>
      </div>
    </main>
  );
}

async function Notice({ searchParams }: SignInPageProps) {
  const { error } = await searchParams;
  const message = error === undefined ? undefined : NOTICES[error];
  if (message === undefined) return null;
  return (
    <p role="alert" className="rounded-md border border-border bg-muted px-4 py-3 text-sm">
      {message}
    </p>
  );
}
