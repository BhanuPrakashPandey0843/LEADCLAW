import { Suspense } from "react";
import { AuthShell } from "@/components/brand/auth-shell";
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
    <AuthShell
      title="Sign in to LeadClaw"
      summary="We email you a one-time code and link. There is no password to remember."
      footer={{ prompt: "New here?", label: "Create an account", href: "/sign-up" }}
    >
      <Suspense fallback={null}>
        <Notice searchParams={searchParams} />
      </Suspense>
      <SignInForm />
    </AuthShell>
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
