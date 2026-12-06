import "server-only";
import { publicEnv } from "@/lib/env";

/**
 * Whether Google sign-in is enabled in the Supabase project (Auth → Providers).
 * Read from Supabase's public auth settings so the button only appears when it
 * will work; cached for 5 minutes. Any failure counts as "disabled".
 */
export async function isGoogleAuthEnabled(): Promise<boolean> {
  if (!publicEnv.supabaseUrl || !publicEnv.supabaseAnonKey) return false;
  try {
    const res = await fetch(`${publicEnv.supabaseUrl}/auth/v1/settings`, {
      headers: { apikey: publicEnv.supabaseAnonKey },
      next: { revalidate: 300 },
      signal: AbortSignal.timeout(3000),
    });
    if (!res.ok) return false;
    const settings = (await res.json()) as { external?: { google?: boolean } };
    return settings.external?.google === true;
  } catch {
    return false;
  }
}
