import { AuthShell } from "@/components/brand/auth-shell";
import { SignInForm } from "../sign-in/sign-in-form";

export default function SignUpPage() {
  return (
    <AuthShell
      title="Create your account"
      summary="Enter your email. We send a code, and your private workspace is ready. No password needed."
      footer={{ prompt: "Already have an account?", label: "Sign in", href: "/sign-in" }}
    >
      <SignInForm submitLabel="Create my account" />
    </AuthShell>
  );
}
