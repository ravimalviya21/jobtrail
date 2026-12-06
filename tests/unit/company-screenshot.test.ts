import type Anthropic from "@anthropic-ai/sdk";
import { RateLimitError } from "@anthropic-ai/sdk";
import { describe, expect, it, vi } from "vitest";
import {
  SCREENSHOT_MAX_COMPANIES,
  normalizeUrl,
  sniffImageType,
  toCompanyInputs,
  type ExtractedCompany,
} from "@/lib/ai/company-extract";

vi.mock("server-only", () => ({}));
const { extractCompaniesFromScreenshot, buildScreenshotPrompt } =
  await import("@/lib/ai/company-screenshot");
const { AiError } = await import("@/lib/ai/client");

const base: ExtractedCompany = {
  name: "Razorpay",
  website: "razorpay.com",
  linkedin_url: null,
  domain_industry: "Fintech",
  size: "large",
  hq_location: "Bengaluru",
  locations: ["Bengaluru", " Bengaluru ", "Mumbai", ""],
  notes: "Payments platform for Indian businesses.",
};

describe("sniffImageType", () => {
  const bytes = (...b: number[]) => new Uint8Array([...b, ...new Array(16).fill(0)]);
  it("detects formats from magic bytes, not the file name", () => {
    expect(sniffImageType(bytes(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a))).toBe("image/png");
    expect(sniffImageType(bytes(0xff, 0xd8, 0xff, 0xe0))).toBe("image/jpeg");
    expect(sniffImageType(bytes(0x47, 0x49, 0x46, 0x38, 0x39, 0x61))).toBe("image/gif");
    const webp = bytes(0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50);
    expect(sniffImageType(webp)).toBe("image/webp");
  });
  it("rejects anything else", () => {
    expect(sniffImageType(new TextEncoder().encode("%PDF-1.4"))).toBeNull();
    expect(sniffImageType(new TextEncoder().encode("<svg xmlns=..."))).toBeNull();
    expect(sniffImageType(new Uint8Array())).toBeNull();
  });
});

describe("normalizeUrl", () => {
  it("adds https and trims a trailing slash", () => {
    expect(normalizeUrl("razorpay.com")).toBe("https://razorpay.com");
    expect(normalizeUrl("https://www.linkedin.com/company/razorpay/")).toBe(
      "https://www.linkedin.com/company/razorpay",
    );
  });
  it("returns null for blanks and non-URLs", () => {
    expect(normalizeUrl(null)).toBeNull();
    expect(normalizeUrl("  ")).toBeNull();
    expect(normalizeUrl("not a url")).toBeNull();
    expect(normalizeUrl("localhost")).toBeNull();
  });
});

describe("toCompanyInputs", () => {
  it("cleans fields into a valid company", () => {
    const [c] = toCompanyInputs([base]);
    expect(c).toMatchObject({
      name: "Razorpay",
      website: "https://razorpay.com",
      domain_industry: "Fintech",
      size: "large",
      hq_location: "Bengaluru",
      locations: ["Bengaluru", "Mumbai"],
      priority: "medium",
      tags: [],
    });
    expect(c.linkedin_url).toBeNull();
  });

  it("drops duplicate names (case-insensitive) and rows without a name", () => {
    const out = toCompanyInputs([base, { ...base, name: "  razorpay " }, { ...base, name: " " }]);
    expect(out.map((c) => c.name)).toEqual(["Razorpay"]);
  });

  it("drops an invalid optional field instead of the whole company", () => {
    const [c] = toCompanyInputs([{ ...base, domain_industry: "x".repeat(300) }]);
    expect(c.name).toBe("Razorpay");
    expect(c.domain_industry).toBeNull();
  });

  it("caps the number of companies", () => {
    const many = Array.from({ length: 30 }, (_, i) => ({ ...base, name: `Co ${i}` }));
    expect(toCompanyInputs(many)).toHaveLength(SCREENSHOT_MAX_COMPANIES);
  });
});

function fakeClient(behaviour: { response?: unknown; error?: unknown }) {
  const calls: Record<string, unknown>[] = [];
  const client = {
    messages: {
      parse: async (params: Record<string, unknown>) => {
        calls.push(params);
        if (behaviour.error) throw behaviour.error;
        return behaviour.response;
      },
    },
  } as unknown as Pick<Anthropic, "messages">;
  return { client, calls };
}

const image = { base64: "aGVsbG8=", mediaType: "image/png" as const };

describe("extractCompaniesFromScreenshot", () => {
  it("sends the image with the user's industry labels and returns clean companies", async () => {
    const { client, calls } = fakeClient({
      response: { stop_reason: "end_turn", parsed_output: { companies: [base] } },
    });
    const out = await extractCompaniesFromScreenshot(image, ["Fintech", "SaaS"], {
      client,
      model: "test-model",
    });
    expect(out.map((c) => c.name)).toEqual(["Razorpay"]);

    const params = calls[0] as {
      model: string;
      messages: { content: { type: string; source?: unknown; text?: string }[] }[];
    };
    expect(params.model).toBe("test-model");
    const [img, text] = params.messages[0].content;
    expect(img).toEqual({
      type: "image",
      source: { type: "base64", media_type: "image/png", data: "aGVsbG8=" },
    });
    expect(text.text).toContain("Fintech, SaaS");
  });

  it("returns an empty list when the screenshot shows no company", async () => {
    const { client } = fakeClient({
      response: { stop_reason: "end_turn", parsed_output: { companies: [] } },
    });
    await expect(extractCompaniesFromScreenshot(image, [], { client })).resolves.toEqual([]);
  });

  it("maps refusals, bad output and API errors to AiError statuses", async () => {
    const cases: [{ response?: unknown; error?: unknown }, number][] = [
      [{ response: { stop_reason: "refusal", parsed_output: null } }, 422],
      [{ response: { stop_reason: "end_turn", parsed_output: { nope: 1 } } }, 502],
      [
        {
          error: new RateLimitError(429, undefined, "rate limited", new Headers()),
        },
        503,
      ],
    ];
    for (const [behaviour, status] of cases) {
      const { client } = fakeClient(behaviour);
      const err = await extractCompaniesFromScreenshot(image, [], { client }).catch((e) => e);
      expect(err).toBeInstanceOf(AiError);
      expect((err as InstanceType<typeof AiError>).status).toBe(status);
    }
  });

  it("only mentions industry labels when the user has some", () => {
    expect(buildScreenshotPrompt([])).not.toContain("existing industry labels");
  });
});
