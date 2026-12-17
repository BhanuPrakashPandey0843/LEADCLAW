"use server";

import { revalidatePath } from "next/cache";
import { profileFromForm, toProfileRpcPayload, toServicesRpcPayload } from "@leadclaw/core";
import { fieldsOf } from "@/lib/form-data";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export interface ProfileFormState {
  readonly status: "idle" | "saved" | "error";
  readonly message?: string;
  readonly fieldErrors?: Readonly<Record<string, string>>;
}

/**
 * Validates the whole profile on the server, then saves it as a new version through the
 * database. The database checks the session again, so this action cannot write a profile
 * for anyone else.
 */
export async function saveProfile(_previous: ProfileFormState, formData: FormData): Promise<ProfileFormState> {
  const result = profileFromForm(fieldsOf(formData));
  if (!result.ok) {
    return {
      status: "error",
      message: "Fix the highlighted fields, then save again.",
      fieldErrors: result.fieldErrors,
    };
  }

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.rpc("save_profile_version", {
    p_profile: toProfileRpcPayload(result.value),
    p_services: toServicesRpcPayload(result.value.services),
  });
  if (error) {
    return { status: "error", message: "We could not save your profile. Check your connection and try again." };
  }

  revalidatePath("/dashboard", "layout");
  return { status: "saved", message: "Saved. New outreach drafts will use this version." };
}
