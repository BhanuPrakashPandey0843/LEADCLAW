import { EmailCodeForm } from "@/components/auth/email-code-form";
import { BrandMark } from "@/components/brand/brand-mark";

export default function SignUpPage() {
  return (
    <main className="flex flex-1 items-center justify-center px-6 py-16">
      <div className="rise w-full max-w-sm space-y-10">
        <div className="space-y-4 text-center">
          <BrandMark className="mx-auto size-12 text-foreground" />
          <h1 className="font-display text-4xl tracking-tight">Create your account</h1>
          <p className="text-sm leading-relaxed text-muted-foreground">
            Enter your email and we send a one-time code. Your workspace is created the first time you sign in, so
            there is no password to set. If you already have an account, this signs you in.
          </p>
        </div>
        <div className="rounded-2xl border border-border bg-surface p-6 shadow-xs">
          <EmailCodeForm mode="sign-up" />
        </div>
      </div>
    </main>
  );
}
