"use client";

import { useSyncExternalStore } from "react";

const noSubscribe = () => () => {};

const utcFormatter = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "UTC" });

/**
 * A timestamp in the viewer's own time zone. The server cannot know that zone, so it renders
 * UTC, and the browser swaps in local time after hydration. The two never disagree on screen.
 */
export function LocalTime({ iso }: { readonly iso: string }) {
  const date = new Date(iso);
  const valid = !Number.isNaN(date.getTime());

  const text = useSyncExternalStore(
    noSubscribe,
    () => (valid ? new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(date) : "Unknown time"),
    () => (valid ? `${utcFormatter.format(date)} UTC` : "Unknown time"),
  );

  return <time dateTime={iso}>{text}</time>;
}
