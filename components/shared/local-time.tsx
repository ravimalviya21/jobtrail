"use client";

import { useSyncExternalStore } from "react";

const subscribe = () => () => {};

type Variant = "datetime" | "date" | "time" | "relative";

function format(iso: string, variant: Variant) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  switch (variant) {
    case "date":
      return d.toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
    case "time":
      return d.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
    case "relative": {
      const diff = (d.getTime() - Date.now()) / 1000;
      const rtf = new Intl.RelativeTimeFormat(undefined, { numeric: "auto" });
      const units: [Intl.RelativeTimeFormatUnit, number][] = [
        ["year", 31536000],
        ["month", 2592000],
        ["week", 604800],
        ["day", 86400],
        ["hour", 3600],
        ["minute", 60],
      ];
      for (const [unit, secs] of units) {
        if (Math.abs(diff) >= secs) return rtf.format(Math.round(diff / secs), unit);
      }
      return "just now";
    }
    default:
      return d.toLocaleString(undefined, {
        weekday: "short",
        day: "numeric",
        month: "short",
        hour: "numeric",
        minute: "2-digit",
      });
  }
}

/**
 * Renders a timestamp in the viewer's local timezone. The server can't know
 * the browser's timezone, so the text is filled in after hydration.
 */
export function LocalTime({
  iso,
  variant = "datetime",
  className,
}: {
  iso: string | null | undefined;
  variant?: Variant;
  className?: string;
}) {
  const isClient = useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
  if (!iso) return <span className={className}>—</span>;
  return (
    <time
      dateTime={iso}
      className={className}
      title={isClient ? new Date(iso).toLocaleString() : undefined}
    >
      {isClient ? format(iso, variant) : " "}
    </time>
  );
}
