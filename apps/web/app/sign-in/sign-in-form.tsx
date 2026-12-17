"use client";

import { useActionState, useState } from "react";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { requestSignInLink, verifySignInCode, type CodeState, type SignInState } from "./actions";

const initialState: SignInState = { status: "idle" };
const initialCodeState: CodeState = {};

interface SignInFormProps {
  readonly submitLabel?: string;
}

export function SignInForm({ submitLabel = "Email me a sign-in link" }: SignInFormProps) {
  // Changing the key remounts the flow, which returns it to the email step.
  const [attempt, setAttempt] = useState(0);
  return <Flow key={attempt} submitLabel={submitLabel} onRestart={() => setAttempt((n) => n + 1)} />;
}

function Flow({ submitLabel, onRestart }: { readonly submitLabel: string; readonly onRestart: () => void }) {
  const [state, action, pending] = useActionState(requestSignInLink, initialState);

  if (state.status === "sent") {
    return (
      <div className="space-y-5">
        <div role="status" className="space-y-1 text-sm">
          <p className="font-medium">Check your inbox</p>
          <p className="text-muted-foreground">
            We emailed <span className="text-foreground">{state.email}</span>. Enter the code, or open the link in this
            browser.
          </p>
        </div>
        <CodeForm email={state.email} />
        <div className="flex justify-between">
          <form action={action}>
            <input type="hidden" name="email" value={state.email} />
            <Button type="submit" variant="ghost" size="sm" disabled={pending}>
              {pending ? "Sending…" : "Send again"}
            </Button>
          </form>
          <Button type="button" variant="ghost" size="sm" onClick={onRestart}>
            Use another email
          </Button>
        </div>
      </div>
    );
  }

  return (
    <form action={action} className="space-y-4">
      <Field label="Email" htmlFor="email" error={state.status === "error" ? state.message : undefined}>
        <Input
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          placeholder="you@example.com"
          defaultValue={state.status === "error" ? state.email : undefined}
          required
          aria-invalid={state.status === "error"}
          className="h-11"
        />
      </Field>
      <Button type="submit" size="lg" className="h-11 w-full" disabled={pending}>
        {pending ? "Sending…" : submitLabel}
      </Button>
    </form>
  );
}

function CodeForm({ email }: { readonly email: string }) {
  const [state, action, pending] = useActionState(verifySignInCode, initialCodeState);
  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="email" value={email} />
      <Field label="Sign-in code" htmlFor="code" error={state.message}>
        <Input
          id="code"
          name="code"
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={8}
          required
          autoFocus
          aria-invalid={state.message !== undefined}
          className="h-12 text-center font-mono text-2xl tracking-[0.4em]"
        />
      </Field>
      <Button type="submit" size="lg" className="h-11 w-full" disabled={pending}>
        {pending ? "Checking…" : "Continue"}
      </Button>
    </form>
  );
}
