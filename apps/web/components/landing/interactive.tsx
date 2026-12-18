"use client";

import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { BrandMark } from "@/components/brand/brand-mark";

/** Fades a block in once, the first time it scrolls into view. */
export function Reveal({ children, delay = 0, className = "" }: { children: ReactNode; delay?: number; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([e]) => {
        if (e?.isIntersecting) {
          el.dataset.in = "";
          io.disconnect();
        }
      },
      { threshold: 0.12 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return (
    <div ref={ref} className={`reveal ${className}`} style={{ transitionDelay: `${delay}ms` }}>
      {children}
    </div>
  );
}

const POSTS = [
  { who: "@maya_builds", text: "Can anyone recommend a Next.js dev for a 6-week MVP? Budget is not the problem.", buyer: true, score: 91, note: "Intent, fit, fresh, reachable" },
  { who: "TalentCo Pune", text: "We are hiring a Senior React Engineer. Full-time, onsite, 3 yrs+.", buyer: false, score: 28, note: "Full-time vacancy, capped under 40" },
  { who: "@growthbro", text: "10x your leads with my AI course. Link in bio. DM me!", buyer: false, score: 12, note: "Promotion, capped" },
  { who: "u/shopowner", text: "Our Shopify theme broke and our developer vanished. Need help this week, will pay.", buyer: true, score: 84, note: "Urgent, paid, clear scope" },
];
const TILT = [-1.2, 1, 0.8, -0.9];

/** Hero board: a claw follows the pointer and stamps each post with its verdict. */
export function HeroBoard() {
  const claw = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState<number | null>(null);
  return (
    <div
      className="relative mx-auto grid max-w-3xl gap-3 sm:grid-cols-2"
      onPointerMove={(e) => {
        if (e.pointerType !== "mouse" || !claw.current) return;
        const r = e.currentTarget.getBoundingClientRect();
        claw.current.style.transform = `translate(${e.clientX - r.left - 20}px, ${e.clientY - r.top - 20}px) rotate(-18deg)`;
        claw.current.style.opacity = "1";
      }}
      onPointerLeave={() => claw.current && (claw.current.style.opacity = "0")}
    >
      {POSTS.map((p, i) => (
        <button
          key={p.who}
          type="button"
          aria-pressed={open === i}
          onClick={() => setOpen(open === i ? null : i)}
          onPointerEnter={(e) => e.pointerType === "mouse" && setOpen(i)}
          onFocus={() => setOpen(i)}
          className="relative overflow-hidden rounded-xl border border-border bg-surface p-4 pr-24 text-left shadow-sm transition-transform duration-300 hover:-translate-y-1"
          style={{ rotate: `${TILT[i]}deg` }}
        >
          <span className="font-mono text-[0.7rem] text-muted-foreground">{p.who}</span>
          <p className={`mt-1.5 text-sm leading-relaxed transition-opacity ${open === i && !p.buyer ? "line-through opacity-50" : ""}`}>{p.text}</p>
          {open === i && (
            <span
              className="stamp absolute right-2 top-2 w-24 rounded-md border-2 px-1.5 py-1 text-center font-mono text-[0.6rem] font-bold uppercase leading-tight tracking-wider"
              style={{ color: p.buyer ? "var(--moss)" : "var(--ember)" }}
            >
              {p.buyer ? "Buyer" : "Gated"} · {p.score}
              <span className="mt-0.5 block font-sans text-[0.6rem] font-normal normal-case tracking-normal">{p.note}</span>
            </span>
          )}
        </button>
      ))}
      <div ref={claw} aria-hidden="true" className="pointer-events-none absolute left-0 top-0 z-10 hidden text-foreground opacity-0 transition-[transform,opacity] duration-150 ease-out lg:block">
        <BrandMark className="size-10 drop-shadow-lg" />
      </div>
      <p className="col-span-full text-center font-mono text-xs text-muted-foreground">Hover, tap or focus a post. The claw judges it.</p>
    </div>
  );
}

const FACTORS: [string, number, string][] = [
  ["Buying intent", 30, "Did they say they need to hire or buy?"],
  ["Skill / service fit", 25, "Does it match what you offer?"],
  ["Freshness", 15, "How recent is the post?"],
  ["Contactability", 15, "Is there a lawful public route?"],
  ["Requirement clarity", 10, "Is the scope specific?"],
  ["Commercial signal", 5, "Any budget or timeline hints?"],
];

/** The real scoring formula, playable. Hard gates cap the score below 40. */
export function Scorer() {
  const [v, setV] = useState([90, 80, 70, 60, 70, 40]);
  const [gate, setGate] = useState(false);
  const raw = FACTORS.reduce((s, f, i) => s + (v[i] ?? 0) * f[1], 0) / 100;
  const score = Math.round(gate ? Math.min(raw, 39) : raw);
  const [tier, colour] = score >= 80 ? ["High", "var(--moss)"] : score >= 60 ? ["Medium", "var(--ochre)"] : score >= 40 ? ["Low", "var(--muted-foreground)"] : ["Archive", "var(--ember)"];
  return (
    <div className="grid gap-8 rounded-3xl border border-border bg-surface p-5 sm:p-8 lg:grid-cols-[1fr_16rem]">
      <div className="space-y-4">
        {FACTORS.map(([name, w, hint], i) => (
          <label key={name} className="block">
            <span className="flex items-baseline justify-between text-sm">
              <span className="font-medium">
                {name} <span className="font-mono text-xs text-muted-foreground">weight {w}</span>
              </span>
              <span className="font-mono text-xs">{v[i]}</span>
            </span>
            <input type="range" min={0} max={100} value={v[i]} aria-label={`${name}: ${hint}`} onChange={(e) => setV(v.map((x, j) => (j === i ? +e.target.value : x)))} className="mt-1 w-full accent-[var(--ember)]" />
            <span className="text-xs text-muted-foreground">{hint}</span>
          </label>
        ))}
        <label className="flex items-center gap-2 rounded-lg bg-muted p-3 text-sm">
          <input type="checkbox" checked={gate} onChange={(e) => setGate(e.target.checked)} className="size-4 accent-[var(--ember)]" />
          This is a full-time job, a promotion or spam (hard gate)
        </label>
      </div>
      <div className="flex flex-col items-center justify-center gap-3" role="status" aria-live="polite">
        <div className="dial grid size-44 place-items-center rounded-full" style={{ "--p": score, "--c": colour } as CSSProperties}>
          <div className="grid size-36 place-items-center rounded-full bg-surface">
            <span className="font-display text-5xl tabular-nums">{score}</span>
          </div>
        </div>
        <span className="rounded-full px-3 py-1 font-mono text-xs font-bold uppercase tracking-widest text-background" style={{ background: colour }}>
          {tier}
        </span>
        {gate && <p className="text-center text-xs text-muted-foreground">Gate applied: raw {Math.round(raw)} capped at 39.</p>}
      </div>
    </div>
  );
}

const SOURCES: [string, string, string][] = [
  ["Hacker News", "mvp", "Official free API. Monthly freelancer threads hold real buyers."],
  ["X (Twitter)", "mvp", "Discovery only, pay-per-read. A human sends every message."],
  ["Manual Capture", "mvp", "Paste a post. AI qualifies and drafts. You send. Covers LinkedIn, Reddit and Indie Hackers safely."],
  ["Freelancer.com", "v1", "Official REST API. Outputs are bid drafts you submit."],
  ["Brave web search", "v1", "Pointer-only. Results are links, not stored copies."],
  ["Inbox alerts", "v1", "Parses job-alert emails in your own mailbox."],
  ["Upwork", "blocked", "Scraping and watcher bots are banned. Deferred."],
  ["LinkedIn", "blocked", "Bans bots and automated messaging. No automation."],
  ["Reddit", "blocked", "Self-service API closed. Excluded for now."],
];
const TAG: Record<string, string> = { mvp: "var(--moss)", v1: "var(--ochre)", blocked: "var(--ember)" };

/** Source policy board, filterable by release. */
export function Sources() {
  const [f, setF] = useState("all");
  return (
    <div>
      <div className="mb-5 flex flex-wrap gap-2" role="group" aria-label="Filter sources">
        {["all", "mvp", "v1", "blocked"].map((k) => (
          <button key={k} type="button" aria-pressed={f === k} onClick={() => setF(k)} className="rounded-full border border-border px-4 py-1.5 font-mono text-xs uppercase tracking-wider transition-colors aria-pressed:border-transparent aria-pressed:bg-foreground aria-pressed:text-background">
            {k}
          </button>
        ))}
      </div>
      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {SOURCES.filter((s) => f === "all" || s[1] === f).map(([n, k, d]) => (
          <li key={n} className="rise rounded-xl border border-border bg-surface p-4">
            <div className="flex items-center justify-between">
              <h3 className="font-medium">{n}</h3>
              <span className="font-mono text-[0.65rem] font-bold uppercase" style={{ color: TAG[k] }}>
                {k === "blocked" ? "No automation" : k}
              </span>
            </div>
            <p className="mt-1.5 text-sm text-muted-foreground">{d}</p>
          </li>
        ))}
      </ul>
    </div>
  );
}

const PAGES: [string, string][] = [
  ["Overview", "Today at a glance: new leads, what needs approval, and source health."],
  ["Discover", "Capture a post by URL or text. The AI qualifies it and drafts a pitch."],
  ["Qualified leads", "Every lead ranked 0 to 100, each score explained factor by factor."],
  ["Lead details", "The original post, evidence quotes, score history and the full activity log."],
  ["Outreach", "Review, edit and approve drafts. Nothing sends without you."],
  ["CRM pipeline", "From discovered to won or lost, with every status change recorded."],
  ["Follow-ups", "At most two scheduled nudges, each approved. A reply stops them all."],
  ["Search settings", "Add a keyword with no code: pick sources, post age and minimum score."],
  ["Profile", "Your skills, portfolio, budget floor and tone. The AI may only claim what is here."],
  ["Analytics", "Reply rate, win rate and cost per lead, by source."],
  ["Admin", "Source health, budgets, kill switches and the dead-letter queue."],
];

/** Dashboard tour as tabs. */
export function PageTour() {
  const [i, setI] = useState(0);
  return (
    <div className="grid gap-6 md:grid-cols-[14rem_1fr]">
      <div role="tablist" aria-label="Dashboard pages" className="flex gap-1 overflow-x-auto md:flex-col">
        {PAGES.map(([n], j) => (
          <button key={n} role="tab" aria-selected={i === j} type="button" onClick={() => setI(j)} className="shrink-0 rounded-lg px-3 py-2 text-left text-sm transition-colors hover:bg-muted aria-selected:bg-foreground aria-selected:text-background">
            <span className="mr-2 font-mono text-xs opacity-60">{String(j + 1).padStart(2, "0")}</span>
            {n}
          </button>
        ))}
      </div>
      <div key={i} role="tabpanel" className="rise grid min-h-56 content-center rounded-2xl border border-border bg-surface p-8">
        <span className="font-mono text-xs uppercase tracking-widest text-ember">Dashboard</span>
        <h3 className="mt-2 font-display text-3xl">{PAGES[i]?.[0]}</h3>
        <p className="mt-3 max-w-md text-muted-foreground">{PAGES[i]?.[1]}</p>
      </div>
    </div>
  );
}
