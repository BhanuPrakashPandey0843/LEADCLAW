"use server";

import { revalidatePath } from "next/cache";
import { searchQueryFromForm } from "@leadclaw/core";
import { z } from "zod";
import { fieldsOf } from "@/lib/form-data";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export interface SearchFormState {
  readonly status: "idle" | "saved" | "error";
  readonly message?: string;
  readonly fieldErrors?: Readonly<Record<string, string>>;
}

const idSchema = z.uuid();

/** Creates a search. The tenant comes from the session, so the browser never sends one. */
export async function createSearch(_previous: SearchFormState, formData: FormData): Promise<SearchFormState> {
  const result = searchQueryFromForm(fieldsOf(formData));
  if (!result.ok) {
    return { status: "error", message: "Fix the highlighted fields, then save again.", fieldErrors: result.fieldErrors };
  }

  const { value } = result;
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.from("search_queries").insert({
    name: value.name,
    phrases: value.phrases,
    exclude_phrases: value.excludePhrases,
    max_age_hours: value.maxAgeHours,
    min_score: value.minScore,
    language: value.language,
    enabled: value.enabled,
  });

  if (error) {
    if (error.code === "23505") {
      return {
        status: "error",
        message: "You already have a search with that name.",
        fieldErrors: { name: "Choose a different name" },
      };
    }
    return { status: "error", message: "We could not save this search. Try again." };
  }

  revalidatePath("/dashboard", "layout");
  return { status: "saved", message: `Saved "${value.name}".` };
}

/** Pauses or resumes a search. A failure is raised so the error boundary reports it. */
export async function setSearchEnabled(id: string, enabled: boolean): Promise<void> {
  if (!idSchema.safeParse(id).success) throw new Error("Unknown search.");
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.from("search_queries").update({ enabled }).eq("id", id);
  if (error) throw new Error("Could not update the search.");
  revalidatePath("/dashboard", "layout");
}

export async function deleteSearch(id: string): Promise<void> {
  if (!idSchema.safeParse(id).success) throw new Error("Unknown search.");
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.from("search_queries").delete().eq("id", id);
  if (error) throw new Error("Could not delete the search.");
  revalidatePath("/dashboard", "layout");
}
