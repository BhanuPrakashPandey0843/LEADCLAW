import type { Metadata } from "next";
import Link from "next/link";
import { Wordmark } from "@/components/brand/brand-mark";
import { HeroBoard, PageTour, Reveal, Scorer, Sources } from "@/components/landing/interactive";
import "./landing.css";

export const metadata: Metadata = {
  title: "LeadClaw AI | Find freelance clients who are already asking",
  description:
    "LeadClaw watches permitted sources for people who need a developer, scores each lead with an explained 0 to 100 score, drafts a personal pitch, and never sends without your approval.",
};

const INTENTS = ["Can anyone recommend a developer?", "Need an MVP built this month", "Our developer is unavailable", "Looking for a Shopify expert", "Want to redesign our website", "Seeking an AI chatbot developer", "Who can build this in Next.js?"];

const STAGES = ["Source discovery", "Raw collection", "Normalization", "Deduplication", "AI extraction", "Qualification", "Scoring", "Prospect research", "Contact verification", "Personalized drafts", "Human approval", "Permitted sending", "Reply tracking", "Follow-ups", "Analytics"];

const TIERS = [
  ["Rules", "Free", "Cheap checks first: keywords, age, duplicates and source policy."],
  ["Haiku-class", "Triage", "A small, fast model extracts structure and filters obvious noise."],
  ["Sonnet-class", "Drafts", "Used only for borderline leads and every personalized draft."],
  ["Opus-class", "On demand", "Runs only when you press Deep review."],
];

const SAFE = [
  ["Human approval", "Semi-automatic is the default. You approve every message."],
  ["At-most-once sending", "A crash or retry can never produce a duplicate message."],
  ["Global and per-source pause", "Kill switches stop everything instantly."],
  ["Daily limits", "Per-channel caps, around 20 emails a day by default."],
  ["Suppression list", "Anyone who declines is never contacted again."],
  ["Signed opt-out links", "Plus reply keywords, and bounce tracking."],
  ["No guessed emails", "Only lawful, publicly listed contact routes."],
  ["Jurisdiction gate", "CAN-SPAM, UK PECR and GDPR, CASL and India DPDP considered."],
  ["No invented facts", "Every claim cites the prospect's post or your profile."],
  ["Injection safe", "The model has no tools. Posts are treated as hostile data."],
];

const CRM = ["Discovered", "AI qualified", "Contact researched", "Drafted", "Sent", "Awaiting reply", "Interested", "Proposal sent", "Won", "Lost", "Declined", "Stale"];

const STACK = ["Next.js + TypeScript", "Tailwind + shadcn/ui", "Supabase Postgres + Auth", "Row Level Security", "Node.js worker", "pg-boss queue", "Anthropic Claude API", "Gmail API", "Zod validation", "Vitest + Playwright", "GitHub Actions", "pnpm monorepo"];

const RELEASES = [
  ["MVP", "Manual Capture, Hacker News and X discovery. AI scoring, dashboard, personalized drafts and the CRM."],
  ["V1", "Gmail sending and reply tracking, follow-ups, analytics, Freelancer.com, inbox alerts and Brave search."],
  ["V2", "More authorized sources, deeper prospect research and optional autonomous email behind gates."],
];

const CHECKS = ["Discover posts from an authorized source", "Save the original post and source URL, immutable", "Detect duplicates in four layers", "Identify genuine freelance requirements", "Tell freelance work from full-time jobs", "Classify the requested technology", "Calculate and explain the score", "Write an individual, verified message", "Track every prospect and outreach status", "Prevent duplicate messages", "Keep a persistent lead history", "Run on a recurring schedule", "Report errors when a source is down", "Respect platform rules and opt-outs"];

function Heading({ kicker, title, sub }: { kicker: string; title: string; sub?: string }) {
  return (
    <Reveal className="mb-10 max-w-2xl">
      <p className="font-mono text-xs uppercase tracking-[0.25em] text-ember">{kicker}</p>
      <h2 className="mt-3 font-display text-4xl leading-tight tracking-tight sm:text-5xl">{title}</h2>
      {sub && <p className="mt-4 text-lg text-muted-foreground">{sub}</p>}
    </Reveal>
  );
}

const cta = "inline-flex h-12 items-center justify-center rounded-full px-7 text-sm font-medium transition-transform hover:-translate-y-0.5";

export default function Home() {
  return (
    <div className="overflow-x-clip">
      <div className="scroll-bar fixed inset-x-0 top-0 z-50 h-0.5 bg-ember" aria-hidden="true" />
      <header className="sticky top-0 z-40 border-b border-border/60 bg-background/80 backdrop-blur">
        <nav className="mx-auto flex h-16 max-w-6xl items-center justify-between px-5" aria-label="Main">
          <Link href="/" aria-label="LeadClaw home"><Wordmark /></Link>
          <div className="hidden items-center gap-6 text-sm text-muted-foreground md:flex">
            {[["How it works", "#how"], ["Score", "#score"], ["Sources", "#sources"], ["Safety", "#safety"], ["Roadmap", "#roadmap"]].map(([l, h]) => (
              <a key={h} href={h} className="transition-colors hover:text-foreground">{l}</a>
            ))}
          </div>
          <div className="flex items-center gap-2 text-sm">
            <Link href="/sign-in" className="rounded-full px-4 py-2 hover:bg-muted">Sign in</Link>
            <Link href="/sign-up" className="rounded-full bg-primary px-4 py-2 font-medium text-primary-foreground hover:opacity-90">Get started</Link>
          </div>
        </nav>
      </header>

      <main>
        <section className="mx-auto max-w-6xl px-5 pb-16 pt-16 text-center sm:pt-24">
          <svg viewBox="0 0 32 32" fill="none" aria-hidden="true" className="claw-draw mx-auto mb-6 size-16">
            <path d="M10 4.5 6.5 27.5" stroke="currentColor" strokeWidth="2.75" strokeLinecap="round" />
            <path d="M16 3.5v25" stroke="var(--ember)" strokeWidth="2.75" strokeLinecap="round" />
            <path d="M22 4.5 25.5 27.5" stroke="currentColor" strokeWidth="2.75" strokeLinecap="round" />
          </svg>
          <p className="rise font-mono text-xs uppercase tracking-[0.3em] text-muted-foreground">AI freelance client discovery</p>
          <h1 className="rise mx-auto mt-4 max-w-4xl font-display text-5xl leading-[1.02] tracking-tight sm:text-7xl" style={{ animationDelay: "80ms" }}>
            Stop hunting for clients. <em className="text-ember">Let the claw</em> find who is already asking.
          </h1>
          <p className="rise mx-auto mt-6 max-w-2xl text-lg text-muted-foreground" style={{ animationDelay: "160ms" }}>
            LeadClaw reads permitted sources for people who publicly say they need a developer, separates real paid projects from noise, and drafts a pitch that only claims what is true. You approve every send.
          </p>
          <div className="rise mt-8 flex flex-wrap justify-center gap-3" style={{ animationDelay: "240ms" }}>
            <Link href="/sign-up" className={`${cta} bg-primary text-primary-foreground`}>Create your account</Link>
            <a href="#how" className={`${cta} border border-border hover:bg-muted`}>See how it works</a>
          </div>
          <div className="mt-14"><HeroBoard /></div>
        </section>

        <div className="ticker-wrap overflow-hidden border-y border-border bg-muted/50 py-3" aria-hidden="true">
          <div className="ticker flex w-max gap-10 font-mono text-sm text-muted-foreground">
            {[...INTENTS, ...INTENTS].map((t, i) => <span key={i}>&ldquo;{t}&rdquo; <span className="text-ember">✦</span></span>)}
          </div>
        </div>

        <section className="mx-auto grid max-w-6xl gap-6 px-5 py-24 md:grid-cols-2">
          <Reveal>
            <p className="font-mono text-xs uppercase tracking-[0.25em] text-ember">The problem</p>
            <h2 className="mt-3 font-display text-4xl tracking-tight sm:text-5xl">Finding clients is a second, unpaid job.</h2>
          </Reveal>
          <Reveal delay={100} className="space-y-4 text-muted-foreground">
            <p>Search X, LinkedIn and Reddit for &ldquo;looking for a website developer&rdquo;. Open each post. Judge how recent and how real it is. Find the company and a contact. Write a message that does not sound copied. Send it. Log it in a spreadsheet. Remember to follow up.</p>
            <p className="text-foreground">LeadClaw automates every repeatable step and leaves the human parts, judgment and the send button, to you.</p>
          </Reveal>
        </section>

        <section id="how" className="mx-auto max-w-6xl scroll-mt-20 px-5 pb-24">
          <Heading kicker="How it works" title="Fifteen stages from a stray post to a won project." sub="Buying intent, not job ads. It recognises demand even without hiring keywords, and it tells a freelance project apart from a vacancy." />
          <ol className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {STAGES.map((s, i) => (
              <Reveal key={s} delay={(i % 3) * 80}>
                <li className={`card-lift flex items-center gap-4 rounded-xl border p-4 ${s === "Human approval" ? "border-ember bg-ember-soft" : "border-border bg-surface"}`}>
                  <span className="font-display text-3xl text-ember tabular-nums">{String(i + 1).padStart(2, "0")}</span>
                  <span className="font-medium">{s}{s === "Human approval" && <span className="block font-mono text-[0.65rem] uppercase text-ember">You are here, always</span>}</span>
                </li>
              </Reveal>
            ))}
          </ol>
        </section>

        <section id="score" className="mx-auto max-w-6xl scroll-mt-20 px-5 pb-24">
          <Heading kicker="Scoring" title="Every score is explained. Play with it." sub="Code calculates and decides. The AI only extracts and drafts. Weights: intent 30, fit 25, freshness 15, contactability 15, clarity 10, commercial signal 5." />
          <Reveal><Scorer /></Reveal>
          <p className="mt-4 text-sm text-muted-foreground">Tiers: 80 to 100 high, 60 to 79 medium, 40 to 59 low, below 40 archived.</p>
        </section>

        <section id="sources" className="mx-auto max-w-6xl scroll-mt-20 px-5 pb-24">
          <Heading kicker="Sources" title="Only where it is allowed." sub="Every source has a policy: storage mode, retention, whether auto-send is allowed. Adding or switching one off never touches the core." />
          <Reveal><Sources /></Reveal>
        </section>

        <section className="border-y border-border bg-surface py-24">
          <div className="mx-auto max-w-6xl px-5">
            <Heading kicker="AI approach" title="The cheapest model that can do the job." sub="Structured JSON outputs with evidence quotes that code verifies against the source text. Roughly $10 to $20 a month at MVP volume." />
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {TIERS.map(([n, tag, d], i) => (
                <Reveal key={n} delay={i * 90}>
                  <div className="card-lift h-full rounded-xl border border-border bg-background p-5" style={{ marginTop: `${i * 10}px` }}>
                    <span className="font-mono text-xs uppercase tracking-widest text-ember">{tag}</span>
                    <h3 className="mt-2 font-display text-2xl">{n}</h3>
                    <p className="mt-2 text-sm text-muted-foreground">{d}</p>
                  </div>
                </Reveal>
              ))}
            </div>
          </div>
        </section>

        <section id="safety" className="mx-auto max-w-6xl scroll-mt-20 px-5 py-24">
          <Heading kicker="Safeguards" title="Non-negotiable, built in from day one." />
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            {SAFE.map(([t, d], i) => (
              <Reveal key={t} delay={(i % 5) * 60}>
                <div className="card-lift h-full rounded-xl border border-border bg-surface p-4">
                  <h3 className="text-sm font-semibold">{t}</h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">{d}</p>
                </div>
              </Reveal>
            ))}
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-5 pb-24">
          <Heading kicker="CRM" title="Every lead has a story, and it is recorded." sub="Replies stop all follow-ups automatically. The history is append-only." />
          <Reveal>
            <ol className="flex flex-wrap gap-2">
              {CRM.map((s, i) => (
                <li key={s} className={`rounded-full border px-4 py-2 text-sm ${s === "Won" ? "border-moss bg-moss-soft" : i > 8 ? "border-border text-muted-foreground" : "border-border bg-surface"}`}>
                  <span className="mr-2 font-mono text-xs text-ember">{i + 1}</span>{s}
                </li>
              ))}
            </ol>
          </Reveal>
        </section>

        <section className="mx-auto max-w-6xl px-5 pb-24">
          <Heading kicker="The dashboard" title="Eleven pages, one workspace." />
          <Reveal><PageTour /></Reveal>
        </section>

        <section id="roadmap" className="border-y border-border bg-surface py-24">
          <div className="mx-auto max-w-6xl px-5">
            <Heading kicker="Roadmap and cost" title="Ship the MVP, then widen carefully." sub="Roughly $30 to $50 a month before launch and $55 to $75 in production. The X read cost is the main driver." />
            <div className="grid gap-4 md:grid-cols-3">
              {RELEASES.map(([r, d], i) => (
                <Reveal key={r} delay={i * 100}>
                  <div className="card-lift h-full rounded-2xl border border-border bg-background p-6">
                    <span className="font-display text-5xl text-ember">{r}</span>
                    <p className="mt-3 text-sm text-muted-foreground">{d}</p>
                  </div>
                </Reveal>
              ))}
            </div>
            <Reveal className="mt-12">
              <h3 className="font-display text-2xl">Built with</h3>
              <ul className="mt-4 flex flex-wrap gap-2">
                {STACK.map((s) => <li key={s} className="rounded-md bg-muted px-3 py-1.5 font-mono text-xs">{s}</li>)}
              </ul>
              <p className="mt-4 text-sm text-muted-foreground">A modular monolith with two processes and shared packages. No microservices, no Redis, no agent frameworks.</p>
            </Reveal>
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-5 py-24">
          <Heading kicker="Definition of done" title="Fourteen things the MVP must prove." />
          <ul className="grid gap-2 sm:grid-cols-2">
            {CHECKS.map((c, i) => (
              <Reveal key={c} delay={(i % 2) * 70}>
                <li className="flex gap-3 rounded-lg border border-border bg-surface p-3 text-sm">
                  <span className="font-mono text-xs text-moss">{String(i + 1).padStart(2, "0")}</span>{c}
                </li>
              </Reveal>
            ))}
          </ul>
        </section>

        <section className="mx-auto max-w-4xl px-5 pb-28 text-center">
          <Reveal>
            <h2 className="font-display text-5xl tracking-tight sm:text-6xl">Your next client is <em className="text-ember">already asking.</em></h2>
            <p className="mx-auto mt-5 max-w-xl text-lg text-muted-foreground">Create an account and capture your first post in minutes.</p>
            <div className="mt-8 flex flex-wrap justify-center gap-3">
              <Link href="/sign-up" className={`${cta} bg-primary text-primary-foreground`}>Get started</Link>
              <Link href="/sign-in" className={`${cta} border border-border hover:bg-muted`}>Sign in</Link>
            </div>
          </Reveal>
        </section>
      </main>

      <footer className="border-t border-border py-8 text-center text-sm text-muted-foreground">
        <Wordmark className="mb-3" />
        <p>Human-approved outreach. Not legal advice.</p>
      </footer>
    </div>
  );
}
