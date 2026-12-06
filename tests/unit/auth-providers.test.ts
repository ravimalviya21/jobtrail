import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/env", () => ({
  publicEnv: { supabaseUrl: "https://example.supabase.co", supabaseAnonKey: "anon" },
}));
const { isGoogleAuthEnabled } = await import("@/lib/auth-providers");

const respond = (body: unknown, ok = true) =>
  vi.spyOn(globalThis, "fetch").mockResolvedValue({ ok, json: async () => body } as Response);

afterEach(() => vi.restoreAllMocks());

describe("isGoogleAuthEnabled", () => {
  it("is true only when Supabase reports the Google provider as enabled", async () => {
    const spy = respond({ external: { google: true, email: true } });
    await expect(isGoogleAuthEnabled()).resolves.toBe(true);
    expect(spy).toHaveBeenCalledWith(
      "https://example.supabase.co/auth/v1/settings",
      expect.objectContaining({ headers: { apikey: "anon" } }),
    );
    respond({ external: { google: false } });
    await expect(isGoogleAuthEnabled()).resolves.toBe(false);
  });

  it("treats errors and odd responses as disabled", async () => {
    respond({}, false);
    await expect(isGoogleAuthEnabled()).resolves.toBe(false);
    respond({ unexpected: true });
    await expect(isGoogleAuthEnabled()).resolves.toBe(false);
    vi.spyOn(globalThis, "fetch").mockRejectedValue(new Error("offline"));
    await expect(isGoogleAuthEnabled()).resolves.toBe(false);
  });
});
