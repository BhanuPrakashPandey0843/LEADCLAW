"use client";

import { useActionState, useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardDescription, CardTitle } from "@/components/ui/card";
import { Field } from "@/components/ui/field";
import { Input, Textarea } from "@/components/ui/input";
import { handOff } from "@/lib/form-submit";
import { createSearch, type SearchFormState } from "./actions";

const initialState: SearchFormState = { status: "idle" };

export function SearchForm() {
  const [state, formAction, pending] = useActionState(createSearch, initialState);
  const formRef = useRef<HTMLFormElement>(null);
  const errors = state.fieldErrors ?? {};

  // A saved search clears the form so the next one can be typed straight away.
  useEffect(() => {
    if (state.status === "saved") formRef.current?.reset();
  }, [state]);

  return (
    <Card className="space-y-6">
      <div className="space-y-1">
        <CardTitle>New search</CardTitle>
        <CardDescription>One phrase per line. A post must match at least one of them to be considered.</CardDescription>
      </div>

      <form ref={formRef} onSubmit={handOff(formAction)} className="space-y-6">
        <Field label="Name" htmlFor="search-name" error={errors.name}>
          <Input id="search-name" name="name" placeholder="Website builds" maxLength={120} required />
        </Field>

        <Field label="Look for" htmlFor="search-phrases" hint="For example: need a website developer" error={errors.phrases}>
          <Textarea id="search-phrases" name="phrases" rows={4} required />
        </Field>

        <Field label="Leave out" htmlFor="search-exclude" hint="Posts containing these are skipped. One per line." error={errors.excludePhrases}>
          <Textarea id="search-exclude" name="excludePhrases" rows={3} />
        </Field>

        <div className="grid gap-6 sm:grid-cols-3">
          <Field label="Newest post, hours" htmlFor="search-age" hint="Up to 720" error={errors.maxAgeHours}>
            <Input id="search-age" name="maxAgeHours" type="number" inputMode="numeric" min={1} max={720} defaultValue={72} />
          </Field>
          <Field label="Minimum score" htmlFor="search-score" hint="0 to 100" error={errors.minScore}>
            <Input id="search-score" name="minScore" type="number" inputMode="numeric" min={0} max={100} defaultValue={60} />
          </Field>
          <Field label="Language" htmlFor="search-language" error={errors.language}>
            <Input id="search-language" name="language" defaultValue="en" maxLength={10} />
          </Field>
        </div>

        <label className="flex items-center gap-3 text-sm">
          <input type="checkbox" name="enabled" defaultChecked className="size-4 accent-current" />
          Start running this search right away
        </label>

        <div aria-live="polite" className="min-h-5 text-sm">
          {state.status === "saved" ? (
            <p className="text-emerald-800 dark:text-emerald-300">{state.message}</p>
          ) : state.status === "error" && state.message ? (
            <p role="alert" className="text-red-700 dark:text-red-400">
              {state.message}
            </p>
          ) : null}
        </div>

        <Button type="submit" disabled={pending}>
          {pending ? "Saving…" : "Save search"}
        </Button>
      </form>
    </Card>
  );
}
