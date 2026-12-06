"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

/**
 * Stores the browser's timezone in a cookie so server-rendered pages can work
 * out the user's "today" (follow-ups, "this week"). Refreshes once if it changed.
 */
export function TimezoneSync({ current }: { current: string | null }) {
  const router = useRouter();
  useEffect(() => {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (tz && tz !== current) {
      document.cookie = `tz=${encodeURIComponent(tz)}; path=/; max-age=31536000; samesite=lax`;
      router.refresh();
    }
  }, [current, router]);
  return null;
}
