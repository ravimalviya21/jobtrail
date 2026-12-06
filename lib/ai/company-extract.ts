import { z } from "zod";
import { COMPANY_SIZES } from "@/lib/constants";
import { companySchema, type CompanyInput } from "@/lib/validations/company";

/** Screenshot → companies: limits shared by the dialog and the route. */
export const SCREENSHOT_DAILY_LIMIT = 30;
export const SCREENSHOT_MAX_BYTES = 5 * 1024 * 1024;
/** Long-edge cap; the browser downscales to this before uploading. */
export const SCREENSHOT_MAX_EDGE = 2576;
export const SCREENSHOT_MAX_COMPANIES = 20;
export const SCREENSHOT_MEDIA_TYPES = [
  "image/png",
  "image/jpeg",
  "image/webp",
  "image/gif",
] as const;
export type ScreenshotMediaType = (typeof SCREENSHOT_MEDIA_TYPES)[number];

/** What Claude returns (structured output). Loose on purpose; `toCompanyInputs` cleans it up. */
export const extractedCompanySchema = z.object({
  name: z.string().describe("Company name as shown, without suffixes like 'Pvt Ltd' or 'Inc.'"),
  website: z.string().nullable().describe("Official website URL or domain, or null"),
  linkedin_url: z.string().nullable().describe("LinkedIn company page URL if visible, or null"),
  domain_industry: z.string().nullable().describe("Short industry label, e.g. Fintech, SaaS"),
  size: z.enum(COMPANY_SIZES).nullable(),
  hq_location: z.string().nullable().describe("Headquarters city, or null"),
  locations: z.array(z.string()).describe("Office or job locations shown (cities)"),
  notes: z.string().nullable().describe("One or two sentences on what the company does"),
});
export const screenshotOutputSchema = z.object({
  companies: z.array(extractedCompanySchema),
});
export type ExtractedCompany = z.infer<typeof extractedCompanySchema>;

/** Detects the image type from its first bytes (the browser's file.type isn't trusted). */
export function sniffImageType(bytes: Uint8Array): ScreenshotMediaType | null {
  const starts = (sig: number[], offset = 0) => sig.every((b, i) => bytes[offset + i] === b);
  if (starts([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return "image/png";
  if (starts([0xff, 0xd8, 0xff])) return "image/jpeg";
  if (starts([0x47, 0x49, 0x46, 0x38])) return "image/gif";
  if (starts([0x52, 0x49, 0x46, 0x46]) && starts([0x57, 0x45, 0x42, 0x50], 8)) return "image/webp";
  return null;
}

/** "razorpay.com" → "https://razorpay.com"; returns null for anything that isn't a plausible URL. */
export function normalizeUrl(value: string | null | undefined): string | null {
  const v = value?.trim();
  if (!v) return null;
  const withScheme = /^https?:\/\//i.test(v) ? v : `https://${v.replace(/^\/+/, "")}`;
  try {
    const url = new URL(withScheme);
    return url.hostname.includes(".") ? url.toString().replace(/\/$/, "") : null;
  } catch {
    return null;
  }
}

const clean = (v: string | null | undefined) => {
  const t = v?.trim();
  return t ? t : undefined;
};

/**
 * Turns Claude's output into valid company inputs: trims, normalises URLs, drops
 * duplicates (case-insensitive name) and any field that fails validation, skips
 * rows without a usable name, and caps the count.
 */
export function toCompanyInputs(extracted: ExtractedCompany[]): CompanyInput[] {
  const seen = new Set<string>();
  const out: CompanyInput[] = [];
  for (const c of extracted) {
    const name = clean(c.name);
    if (!name || seen.has(name.toLowerCase())) continue;

    const candidate: Record<string, unknown> = {
      name,
      website: normalizeUrl(c.website) ?? undefined,
      linkedin_url: normalizeUrl(c.linkedin_url) ?? undefined,
      domain_industry: clean(c.domain_industry),
      size: c.size ?? undefined,
      hq_location: clean(c.hq_location),
      locations: [...new Set(c.locations.map((l) => l.trim()).filter(Boolean))].slice(0, 20),
      notes: clean(c.notes),
      tags: [],
      priority: "medium",
    };

    let parsed = companySchema.safeParse(candidate);
    // Drop whichever optional fields are invalid (e.g. an over-long label) and try again.
    if (!parsed.success) {
      for (const issue of parsed.error.issues) {
        const key = issue.path[0];
        if (typeof key === "string" && key !== "name") delete candidate[key];
      }
      parsed = companySchema.safeParse(candidate);
    }
    if (!parsed.success) continue;

    seen.add(name.toLowerCase());
    out.push(parsed.data);
    if (out.length >= SCREENSHOT_MAX_COMPANIES) break;
  }
  return out;
}
