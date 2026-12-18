import { EmailCodeForm } from "@/components/auth/email-code-form";

/** The sign-in form. The email-and-code flow it shares with sign-up lives in components/auth. */
export function SignInForm() {
  return <EmailCodeForm mode="sign-in" />;
}
