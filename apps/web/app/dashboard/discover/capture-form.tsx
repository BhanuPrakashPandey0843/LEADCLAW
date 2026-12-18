"use client";

import Link from "next/link";
import { useActionState, useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardDescription, CardTitle } from "@/components/ui/card";
import { Field } from "@/components/ui/field";
import { Input, Textarea } from "@/components/ui/input";
import { handOff } from "@/lib/form-submit";
import { capturePost, type CaptureState } from "./actions";

const initialState: CaptureState = { status: "idle" };

export function CaptureForm() {
  const [state, formAction, pending] = useActionState(capturePost, initialState);
  const formRef = useRef<HTMLFormElement>(null);
  const errors = state.fieldErrors ?? {};
  const kept = state.status === "saved" || state.status === "linked" || state.status === "duplicate";

  // A saved post clears the form, so the next one can be pasted straight away. A duplicate keeps
  // the text, so nothing the member wrote is lost while they look at the lead it belongs to.
  useEffect(() => {
    if (state.status === "saved" || state.status === "linked") formRef.current?.reset();
  }, [state]);

  return (
    <Card className="space-y-6">
      <div className="space-y-1">
        <CardTitle>New capture</CardTitle>
        <CardDescription>
          Only paste posts that are public. Never paste private messages or anything you were not meant to see.
        </CardDescription>
      </div>

      <form ref={formRef} onSubmit={handOff(formAction)} className="space-y-6">
        <Field
          label="Link to the post"
          htmlFor="capture-url"
          hint="The address from your browser. Tracking codes are removed."
          error={errors.sourceUrl}
        >
          <Input
            id="capture-url"
            name="sourceUrl"
            type="url"
            inputMode="url"
            placeholder="https://"
            required
            aria-invalid={Boolean(errors.sourceUrl)}
          />
        </Field>

        <Field
          label="Post text"
          htmlFor="capture-content"
          hint="Paste the whole post. Between 20 and 20,000 characters."
          error={errors.content}
        >
          <Textarea
            id="capture-content"
            name="content"
            rows={8}
            required
            aria-invalid={Boolean(errors.content)}
          />
        </Field>

        <Field
          label="Author (optional)"
          htmlFor="capture-author"
          hint="A username or name, if the post shows one."
          error={errors.authorHandle}
        >
          <Input id="capture-author" name="authorHandle" maxLength={200} />
        </Field>

        <div aria-live="polite" className="min-h-5 text-sm">
          {kept ? (
            <p role="status" className="text-moss">
              {state.message}{" "}
              {state.leadId ? (
                <Link href={`/dashboard/leads/${state.leadId}`} className="font-medium underline underline-offset-4">
                  Open the lead
                </Link>
              ) : null}
            </p>
          ) : state.status === "error" && state.message ? (
            <p role="alert" className="text-red-700 dark:text-red-400">
              {state.message}
            </p>
          ) : null}
        </div>

        <Button type="submit" disabled={pending}>
          {pending ? "Saving…" : "Save capture"}
        </Button>
      </form>
    </Card>
  );
}
