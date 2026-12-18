"use client";

import { useActionState, useState } from "react";
import { MAX_SERVICES, SERVICE_LEVELS } from "@leadclaw/core";
import { Button } from "@/components/ui/button";
import { Card, CardDescription, CardTitle } from "@/components/ui/card";
import { Field } from "@/components/ui/field";
import { Input, Textarea, selectClassName } from "@/components/ui/input";
import { handOff } from "@/lib/form-submit";
import type { StoredProfile } from "@/lib/data";
import { saveProfile, type ProfileFormState } from "./actions";

interface ServiceRow {
  readonly key: string;
  readonly category: string;
  readonly skill: string;
  readonly level: string;
  readonly portfolioUrl: string;
  readonly outcomeText: string;
}

let rowCounter = 0;

function newRow(values: Partial<Omit<ServiceRow, "key">> = {}): ServiceRow {
  rowCounter += 1;
  return {
    key: `service-${rowCounter}`,
    category: "",
    skill: "",
    level: "",
    portfolioUrl: "",
    outcomeText: "",
    ...values,
  };
}

const initialState: ProfileFormState = { status: "idle" };

export function ProfileForm({ profile }: { readonly profile: StoredProfile | null }) {
  const [state, formAction, pending] = useActionState(saveProfile, initialState);
  const [services, setServices] = useState<ServiceRow[]>(() =>
    (profile?.services ?? []).map((service) =>
      newRow({
        category: service.category,
        skill: service.skill,
        level: service.level ?? "",
        portfolioUrl: service.portfolioUrl ?? "",
        outcomeText: service.outcomeText,
      }),
    ),
  );
  const errors = state.fieldErrors ?? {};

  const updateRow = (key: string, patch: Partial<ServiceRow>) =>
    setServices((rows) => rows.map((row) => (row.key === key ? { ...row, ...patch } : row)));

  const removeRow = (key: string) => setServices((rows) => rows.filter((row) => row.key !== key));

  // The services list is submitted as one JSON field, so every row is validated by the same
  // core rules, whether or not JavaScript is running.
  const servicesJson = JSON.stringify(
    services.map(({ category, skill, level, portfolioUrl, outcomeText }) => ({
      category,
      skill,
      level,
      portfolioUrl,
      outcomeText,
    })),
  );

  return (
    <form onSubmit={handOff(formAction)} className="space-y-8">
      <Card className="space-y-6">
        <div className="space-y-1">
          <CardTitle>About you</CardTitle>
          <CardDescription>Shown to prospects only through the drafts you approve.</CardDescription>
        </div>

        <Field
          label="Headline"
          htmlFor="headline"
          hint="One line about what you build. Up to 120 characters."
          error={errors.headline}
        >
          <Input id="headline" name="headline" maxLength={120} defaultValue={profile?.headline ?? ""} />
        </Field>

        <div className="grid gap-6 sm:grid-cols-2">
          <Field label="Availability" htmlFor="availability" error={errors.availability}>
            <Input
              id="availability"
              name="availability"
              placeholder="Part-time, 20 hours a week"
              defaultValue={profile?.availability ?? ""}
            />
          </Field>
          <Field label="Countries you can work with" htmlFor="countries" hint="Two-letter codes, comma separated." error={errors.countries}>
            <Input id="countries" name="countries" placeholder="IN, US, GB" defaultValue={profile?.countries.join(", ") ?? ""} />
          </Field>
        </div>

        <div className="grid gap-6 sm:grid-cols-[1fr_8rem]">
          <Field label="Minimum budget" htmlFor="minBudgetAmount" hint="Leave blank for no minimum." error={errors.minBudgetAmount}>
            <Input
              id="minBudgetAmount"
              name="minBudgetAmount"
              type="number"
              inputMode="decimal"
              min={0}
              step="any"
              defaultValue={profile?.minBudgetAmount ?? ""}
            />
          </Field>
          <Field label="Currency" htmlFor="minBudgetCurrency" error={errors.minBudgetCurrency}>
            <Input id="minBudgetCurrency" name="minBudgetCurrency" maxLength={3} defaultValue={profile?.minBudgetCurrency ?? "USD"} />
          </Field>
        </div>

        <Field label="Tone for drafts" htmlFor="tone" hint="How you like to sound, for example direct and warm." error={errors.tone}>
          <Textarea id="tone" name="tone" rows={2} defaultValue={profile?.tone ?? ""} />
        </Field>
      </Card>

      <Card className="space-y-6">
        <div className="space-y-1">
          <CardTitle>Outreach requirements</CardTitle>
          <CardDescription>
            Outreach emails must carry your postal address and a working way to opt out. Without both, nothing sends.
          </CardDescription>
        </div>

        <Field label="Postal address" htmlFor="postalAddress" error={errors.postalAddress}>
          <Textarea id="postalAddress" name="postalAddress" rows={2} defaultValue={profile?.postalAddress ?? ""} />
        </Field>

        <Field label="Opt-out line" htmlFor="optOutFooter" hint="Added to the end of every outreach email." error={errors.optOutFooter}>
          <Input id="optOutFooter" name="optOutFooter" defaultValue={profile?.optOutFooter ?? ""} />
        </Field>

        <Field label="Signature" htmlFor="signature" error={errors.signature}>
          <Input id="signature" name="signature" defaultValue={profile?.signature ?? ""} />
        </Field>
      </Card>

      <Card className="space-y-6">
        <div className="flex items-start justify-between gap-4">
          <div className="space-y-1">
            <CardTitle>Services</CardTitle>
            <CardDescription>What you offer. Drafts only claim skills listed here.</CardDescription>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={services.length >= MAX_SERVICES}
            onClick={() => setServices((rows) => [...rows, newRow()])}
          >
            Add a service
          </Button>
        </div>

        {errors.services ? (
          <p role="alert" className="text-xs text-red-700 dark:text-red-400">
            {errors.services}
          </p>
        ) : null}

        {services.length === 0 ? (
          <p className="text-sm text-muted-foreground">No services yet. Add at least one before outreach can send.</p>
        ) : null}

        <ol className="space-y-4">
          {services.map((row, index) => {
            const id = (name: string) => `service-${row.key}-${name}`;
            const error = (name: string) => errors[`services.${index}.${name}`];
            return (
              <li key={row.key} className="space-y-4 rounded-lg border border-border p-4">
                <div className="grid gap-4 sm:grid-cols-3">
                  <Field label="Category" htmlFor={id("category")} error={error("category")}>
                    <Input
                      id={id("category")}
                      value={row.category}
                      placeholder="Web development"
                      onChange={(event) => updateRow(row.key, { category: event.target.value })}
                    />
                  </Field>
                  <Field label="Skill" htmlFor={id("skill")} error={error("skill")}>
                    <Input
                      id={id("skill")}
                      value={row.skill}
                      placeholder="Next.js"
                      onChange={(event) => updateRow(row.key, { skill: event.target.value })}
                    />
                  </Field>
                  <Field label="Level" htmlFor={id("level")} error={error("level")}>
                    <select
                      id={id("level")}
                      className={selectClassName}
                      value={row.level}
                      onChange={(event) => updateRow(row.key, { level: event.target.value })}
                    >
                      <option value="">Not stated</option>
                      {SERVICE_LEVELS.map((level) => (
                        <option key={level} value={level}>
                          {level.charAt(0).toUpperCase() + level.slice(1)}
                        </option>
                      ))}
                    </select>
                  </Field>
                </div>
                <Field
                  label="Portfolio link"
                  htmlFor={id("portfolioUrl")}
                  hint="Optional. Must start with https://"
                  error={error("portfolioUrl")}
                >
                  <Input
                    id={id("portfolioUrl")}
                    type="url"
                    value={row.portfolioUrl}
                    placeholder="https://example.com/work"
                    onChange={(event) => updateRow(row.key, { portfolioUrl: event.target.value })}
                  />
                </Field>
                <Field label="Outcome" htmlFor={id("outcomeText")} hint="Optional. A result you can stand behind." error={error("outcomeText")}>
                  <Input
                    id={id("outcomeText")}
                    value={row.outcomeText}
                    onChange={(event) => updateRow(row.key, { outcomeText: event.target.value })}
                  />
                </Field>
                <div className="flex justify-end">
                  <Button type="button" variant="ghost" size="sm" onClick={() => removeRow(row.key)}>
                    Remove
                  </Button>
                </div>
              </li>
            );
          })}
        </ol>
        <input type="hidden" name="services" value={servicesJson} />
      </Card>

      <div className="sticky bottom-0 flex flex-wrap items-center justify-between gap-4 border-t border-border bg-background py-4">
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
          {pending ? "Saving…" : "Save profile"}
        </Button>
      </div>
    </form>
  );
}
