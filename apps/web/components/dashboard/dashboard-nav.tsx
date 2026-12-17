"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { NavGroup, NavItem } from "@/lib/navigation";
import { cn } from "@/lib/utils";

/** A page is current when the path is its href or sits beneath it. Overview matches only itself. */
function isCurrent(pathname: string, href: string | null): boolean {
  if (href === null) return false;
  if (href === "/dashboard") return pathname === href;
  return pathname === href || pathname.startsWith(`${href}/`);
}

/** Vertical rail used from the md breakpoint up. */
export function DashboardNav({ groups }: { readonly groups: readonly NavGroup[] }) {
  const pathname = usePathname();

  return (
    <nav aria-label="Main" className="space-y-8">
      {groups.map((group) => (
        <div key={group.label} className="space-y-2">
          <p className="px-3 font-mono text-[0.68rem] uppercase tracking-[0.18em] text-muted-foreground">
            {group.label}
          </p>
          <ul className="space-y-0.5">
            {group.items.map((item) => (
              <li key={item.label}>
                <RailItem item={item} current={isCurrent(pathname, item.href)} />
              </li>
            ))}
          </ul>
        </div>
      ))}
    </nav>
  );
}

function RailItem({ item, current }: { readonly item: NavItem; readonly current: boolean }) {
  if (item.href === null) {
    return (
      <span
        title="Coming in a later step"
        className="flex items-center justify-between rounded-md px-3 py-2 text-sm text-muted-foreground/60"
      >
        {item.label}
        <span className="font-mono text-[0.62rem] uppercase tracking-wider">Soon</span>
      </span>
    );
  }

  return (
    <Link
      href={item.href}
      aria-current={current ? "page" : undefined}
      className={cn(
        "relative flex items-center rounded-md px-3 py-2 text-sm transition-colors",
        current
          ? "bg-surface font-medium text-foreground shadow-xs"
          : "text-muted-foreground hover:bg-muted hover:text-foreground",
      )}
    >
      {current ? <span aria-hidden="true" className="absolute inset-y-2 left-0 w-0.5 rounded-full bg-ember" /> : null}
      {item.label}
    </Link>
  );
}

/** Horizontal strip for small screens. It scrolls sideways rather than wrapping onto new lines. */
export function DashboardNavBar({ groups }: { readonly groups: readonly NavGroup[] }) {
  const pathname = usePathname();
  const items = groups.flatMap((group) => group.items);

  return (
    <nav aria-label="Main" className="-mx-5 overflow-x-auto px-5">
      <ul className="flex w-max gap-1">
        {items.map((item) => {
          if (item.href === null) {
            return (
              <li key={item.label}>
                <span className="inline-flex items-center rounded-md px-3 py-1.5 text-sm text-muted-foreground/60">
                  {item.label}
                </span>
              </li>
            );
          }
          const current = isCurrent(pathname, item.href);
          return (
            <li key={item.label}>
              <Link
                href={item.href}
                aria-current={current ? "page" : undefined}
                className={cn(
                  "inline-flex items-center rounded-md px-3 py-1.5 text-sm transition-colors",
                  current
                    ? "bg-surface font-medium text-foreground shadow-xs"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                {item.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
