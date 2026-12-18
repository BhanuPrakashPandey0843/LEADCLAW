"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { requestSignInLink, verifySignInCode, type CodeState, type SignInState } from "@/app/sign-in/actions";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { handOff } from "@/lib/form-submit";

export type AuthMode = "sign-in" | "sign-up";

const MODE_COPY = {
  "sign-in": {
    submit: "Email me a sign-in code",
    footer: "New to LeadClaw?",
    footerLink: { href: "/sign-up", label: "Create an account" },
  },
  "sign-up": {
    submit: "Create my account",
    footer: "Already have an account?",
    footerLink: { href: "/sign-in", label: "Sign in" },
  },
} as const;

const initialSend: SignInState = { status: "idle" };
const initialCode: CodeState = {};

/**
 * Sign-in and sign-up share one flow: enter an email, then enter the emailed code or open the
 * link. Creating the account on first use is the server's job (see sign-in/actions.ts).
 */
export function EmailCodeForm({ mode }: { readonly mode: AuthMode }) {
  const [state, sendAction, sending] = useActionState(requestSignInLink, initialSend);
  // Remembers a code step the member chose to leave, so it does not reappear on its own.
  const [left, setLeft] = useState<SignInState | null>(null);
  const copy = MODE_COPY[mode];

  if (state.status === "sent" && state !== left) {
    return <CodeStep email={state.email} onChangeEmail={() => setLeft(state)} />;
  }

  return (
    <div className="space-y-6">
      <form onSubmit={handOff(sendAction)} className="space-y-4">
        <Field label="Email" htmlFor="auth-email" error={state.status === "error" ? state.message : undefined}>
          <Input
            id="auth-email"
            name="email"
            type="email"
            autoComplete="email"
            placeholder="you@example.com"
            defaultValue={state.status === "idle" ? "" : state.email}
            required
            autoFocus
            aria-invalid={state.status === "error"}
          />
        </Field>
        <Button type="submit" className="w-full" disabled={sending}>
          {sending ? "Sending your code…" : copy.submit}
        </Button>
      </form>

      <p className="text-center text-sm text-muted-foreground">
        {copy.footer}{" "}
        <Link href={copy.footerLink.href} className="font-medium text-ember underline-offset-4 hover:underline">
          {copy.footerLink.label}
        </Link>
      </p>
    </div>
  );
}

function CodeStep({ email, onChangeEmail }: { readonly email: string; readonly onChangeEmail: () => void }) {
  const [codeState, verifyAction, verifying] = useActionState(verifySignInCode, initialCode);
  const [resendState, resendAction, resending] = useActionState(requestSignInLink, initialSend);

  return (
    <div className="space-y-6">
      <p className="text-sm leading-relaxed text-muted-foreground">
        We sent a code and a link to <span className="font-medium text-foreground">{email}</span>. Enter the code
        below, or open the link on this device. The code also works on another device.
      </p>

      <form onSubmit={handOff(verifyAction)} className="space-y-4">
        <input type="hidden" name="email" value={email} />
        <Field
          label="Sign-in code"
          htmlFor="auth-code"
          hint="Six digits. Each code works once."
          error={codeState.message}
        >
          <Input
            id="auth-code"
            name="code"
            inputMode="numeric"
            autoComplete="one-time-code"
            placeholder="123456"
            maxLength={10}
            required
            autoFocus
            aria-invalid={Boolean(codeState.message)}
            className="font-mono tracking-[0.3em]"
          />
        </Field>
        <Button type="submit" className="w-full" disabled={verifying}>
          {verifying ? "Checking…" : "Sign in"}
        </Button>
      </form>

      <div className="space-y-3 border-t border-border pt-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <form onSubmit={handOff(resendAction)}>
            <input type="hidden" name="email" value={email} />
            <Button type="submit" variant="outline" size="sm" disabled={resending}>
              {resending ? "Sending…" : "Send a new code"}
            </Button>
          </form>
          <Button type="button" variant="ghost" size="sm" onClick={onChangeEmail}>
            Use a different email
          </Button>
        </div>
        <div aria-live="polite" className="min-h-5 text-xs">
          {resendState.status === "sent" ? (
            <p role="status" className="text-moss">
              We sent a new code to {email}.
            </p>
          ) : resendState.status === "error" ? (
            <p role="alert" className="text-red-700 dark:text-red-400">
              {resendState.message}
            </p>
          ) : null}
        </div>
        <p className="text-xs text-muted-foreground">Nothing after a minute? Check your spam folder.</p>
      </div>
    </div>
  );
}
