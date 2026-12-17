import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

/**
 * The LeadClaw mark: three claw strokes, with the middle stroke in the ember accent.
 * It is decorative, so assistive technology skips it. The wordmark carries the name.
 */
export function BrandMark({ className, ...props }: ComponentProps<"svg">) {
  return (
    <svg
      viewBox="0 0 32 32"
      fill="none"
      aria-hidden="true"
      className={cn("size-8 shrink-0", className)}
      {...props}
    >
      <path d="M10 4.5 6.5 27.5" stroke="currentColor" strokeWidth="2.75" strokeLinecap="round" />
      <path d="M16 3.5v25" stroke="var(--ember)" strokeWidth="2.75" strokeLinecap="round" />
      <path d="M22 4.5 25.5 27.5" stroke="currentColor" strokeWidth="2.75" strokeLinecap="round" />
    </svg>
  );
}

export function Wordmark({ className }: { readonly className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <BrandMark />
      <span className="font-display text-[1.35rem] leading-none tracking-tight">LeadClaw</span>
      <span className="mt-0.5 font-mono text-[0.6rem] uppercase tracking-[0.2em] text-muted-foreground">AI</span>
    </span>
  );
}
