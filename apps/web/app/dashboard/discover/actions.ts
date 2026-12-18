"use server";

import { createHash } from "node:crypto";
import { revalidatePath } from "next/cache";
import { captureFromForm, normalizePostText, textGroupKey } from "@leadclaw/core";
import { z } from "zod";
import { fieldsOf } from "@/lib/form-data";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export interface CaptureState {
  readonly status: "idle" | "saved" | "linked" | "duplicate" | "error";
  readonly message?: string;
  readonly leadId?: string;
  readonly fieldErrors?: Readonly<Record<string, string>>;
}

const outcomeSchema = z.object({
  status: z.enum(["created", "linked", "duplicate"]),
  leadId: z.uuid(),
});

const SESSION_ENDED = "Your session has ended. Sign in again to save this post.";
const SAVE_FAILED = "We could not save this post. Check your connection and try again.";

/**
 * Records a post the member found. The database decides whether it is new, the same link again,
 * or the same text under another link, so the answer is always consistent. The text hash is
 * computed here so the stored copy and the duplicate check use the same normalization.
 */
export async function capturePost(_previous: CaptureState, formData: FormData): Promise<CaptureState> {
  const result = captureFromForm(fieldsOf(formData));
  if (!result.ok) {
    return { status: "error", message: "Fix the highlighted fields, then save again.", fieldErrors: result.fieldErrors };
  }

  const { sourceUrl, content, authorHandle } = result.value;
  const textHash = createHash("sha256").update(normalizePostText(content)).digest("hex");

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("capture_manual_post", {
    p_source_url: sourceUrl,
    p_content: content,
    p_text_hash: textHash,
    p_group_key: textGroupKey(textHash),
    p_author_handle: authorHandle ?? null,
  });

  if (error) {
    // 42501: no signed-in member, or row level security refused the write.
    if (error.code === "42501") return { status: "error", message: SESSION_ENDED };
    // 23505: two saves of the same post raced, and the other one won.
    if (error.code === "23505") {
      return { status: "duplicate", message: "This post was saved a moment ago. It is in your captures." };
    }
    return { status: "error", message: SAVE_FAILED };
  }

  const outcome = outcomeSchema.safeParse(data);
  if (!outcome.success) return { status: "error", message: SAVE_FAILED };

  revalidatePath("/dashboard", "layout");
  const { leadId } = outcome.data;

  if (outcome.data.status === "created") {
    return { status: "saved", leadId, message: "Saved. This post is waiting to be scored." };
  }
  if (outcome.data.status === "linked") {
    return {
      status: "linked",
      leadId,
      message: "This text is already a lead, so this link has joined it. Nothing was scored twice.",
    };
  }
  return { status: "duplicate", leadId, message: "You already saved this link. It is in your captures." };
}
