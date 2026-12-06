import "server-only";
import { cookies } from "next/headers";

export const TZ_COOKIE = "tz";

export function isValidTimeZone(tz: string | undefined): tz is string {
  if (!tz || tz.length > 64) return false;
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

/** The browser's IANA timezone (set by <TimezoneSync/>), or UTC until it's known. */
export async function getUserTimeZone() {
  const tz = (await cookies()).get(TZ_COOKIE)?.value;
  return isValidTimeZone(tz) ? tz : "UTC";
}

/** Offset (ms) of `timeZone` from UTC at instant `at`. */
function tzOffset(at: Date, timeZone: string) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).formatToParts(at);
  const get = (t: string) => Number(parts.find((p) => p.type === t)?.value);
  const asUtc = Date.UTC(
    get("year"),
    get("month") - 1,
    get("day"),
    get("hour"),
    get("minute"),
    get("second"),
  );
  return asUtc - Math.floor(at.getTime() / 1000) * 1000;
}

/** UTC instant of local midnight for a YYYY-MM-DD date in `timeZone`. */
export function zonedMidnight(dateISO: string, timeZone: string) {
  const guess = new Date(`${dateISO}T00:00:00Z`);
  const first = new Date(guess.getTime() - tzOffset(guess, timeZone));
  // Re-check once in case the offset differs at the target instant (DST edges).
  return new Date(guess.getTime() - tzOffset(first, timeZone));
}
