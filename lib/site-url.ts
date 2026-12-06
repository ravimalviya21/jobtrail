import "server-only";
import { headers } from "next/headers";
import { publicEnv } from "@/lib/env";

/** Base URL for auth redirects: the request origin, falling back to NEXT_PUBLIC_SITE_URL. */
export async function getSiteUrl() {
  const h = await headers();
  const origin = h.get("origin");
  if (origin) return origin.replace(/\/$/, "");
  const host = h.get("x-forwarded-host") ?? h.get("host");
  if (host) {
    const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
    return `${proto}://${host}`;
  }
  return publicEnv.siteUrl.replace(/\/$/, "");
}
