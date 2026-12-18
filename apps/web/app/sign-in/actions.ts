"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { getEnv } from "@/lib/env";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export type SignInState =
  | { readonly status: "idle" }
  | { readonly status: "sent"; readonly email: string }
  | { readonly status: "error"; readonly message: string; readonly email: string };

export interface CodeState {
  readonly message?: string;
}

const emailSchema = z.email({ error: "Enter a valid email address" }).max(320, "Use an email under 320 characters");
const codeSchema = z.string().regex(/^\d{6,8}$/, "Enter the code from your email");

/** Turns an auth error code into a message a member can act on. */
function sendFailureMessage(code: string | undefined): string {
  if (code === "over_email_send_rate_limit" || code === "over_request_rate_limit") {
    return "Too many codes were requested for this email. Wait a few minutes, then try again.";
  }
  return "We could not send the email. Wait a minute and try again.";
}

/** Emails a one-time link and code. Creating the account on first use is intentional. */
export async function requestSignInLink(_previous: SignInState, formData: FormData): Promise<SignInState> {
  const email = String(formData.get("email") ?? "").trim();
  const parsed = emailSchema.safeParse(email);
  if (!parsed.success) {
    return { status: "error", email, message: parsed.error.issues[0]?.message ?? "Enter a valid email address" };
  }

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.signInWithOtp({
    email: parsed.data,
    options: {
      emailRedirectTo: `${getEnv().APP_BASE_URL}/auth/callback`,
      shouldCreateUser: true,
    },
  });
  if (error) {
    // The real reason is written to the server log. The member sees a plain-language message only.
    console.error("[auth] could not send the sign-in code", {
      status: error.status,
      code: error.code,
      message: error.message,
    });
    return { status: "error", email, message: sendFailureMessage(error.code) };
  }
  return { status: "sent", email: parsed.data };
}

/** Signs in with the emailed code. Works even when the email is read on another device. */
export async function verifySignInCode(_previous: CodeState, formData: FormData): Promise<CodeState> {
  const email = emailSchema.safeParse(String(formData.get("email") ?? ""));
  const code = codeSchema.safeParse(String(formData.get("code") ?? "").replace(/\s/g, ""));
  if (!email.success || !code.success) return { message: "Enter the code from your email" };

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.verifyOtp({ email: email.data, token: code.data, type: "email" });
  if (error) {
    // The member sees a plain-language message. The real reason is written to the server log.
    console.error("[auth] could not verify the sign-in code", {
      status: error.status,
      code: error.code,
      message: error.message,
    });
    return { message: "That code is wrong or has expired. Check it or send a new one." };
  }

  const { error: membershipError } = await supabase.rpc("ensure_membership");
  if (membershipError) {
    console.error("[auth] could not prepare the workspace", {
      code: membershipError.code,
      message: membershipError.message,
    });
    await supabase.auth.signOut();
    return { message: "We could not prepare your workspace. Send a new code and try again." };
  }

  redirect("/dashboard");
}
