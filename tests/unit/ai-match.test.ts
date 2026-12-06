import Anthropic, { BadRequestError, RateLimitError } from "@anthropic-ai/sdk";
import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const { MatchError, buildPrompt, runMatch, truncate } = await import("@/lib/ai/match");
const { matchResultSchema } = await import("@/lib/ai/schema");

const input = {
  role: "SDE",
  company: "Acme",
  jobDescription: "Go, Postgres",
  resumeText: "Go dev",
};
const good = {
  score: 72.4,
  summary: "Solid backend match with Go and Postgres, light on Kubernetes.",
  matched_skills: ["Go", "PostgreSQL"],
  missing_skills: ["Kubernetes"],
  suggestions: ["Quantify the latency work", "Add the Kafka project", "Move Go skills to the top"],
};

/** A stand-in client whose messages.parse resolves to `response` or throws `error`. */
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

async function failure(behaviour: { response?: unknown; error?: unknown }) {
  const { client } = fakeClient(behaviour);
  try {
    await runMatch(input, { client, model: "test-model" });
  } catch (e) {
    return e;
  }
  throw new Error("expected runMatch to fail");
}

describe("AI match", () => {
  it("wraps untrusted text in tags and truncates long input", () => {
    const p = buildPrompt({ ...input, jobDescription: "x".repeat(40_000) });
    expect(p).toContain("<job_description>");
    expect(p).toContain("<resume>\nGo dev\n</resume>");
    expect(p).toContain("[…truncated]");
    expect(truncate("  hi  ")).toBe("hi");
  });

  it("returns a validated result with the score rounded", async () => {
    const { client, calls } = fakeClient({
      response: { stop_reason: "end_turn", model: "claude-opus-5-5", parsed_output: good },
    });
    const { result, model } = await runMatch(input, { client, model: "claude-opus-5-5" });
    expect(result.score).toBe(72);
    expect(model).toBe("claude-opus-5-5");
    expect(calls[0].model).toBe("claude-opus-5-5");
    expect((calls[0].output_config as { format: unknown }).format).toBeDefined();
    expect(calls[0].thinking).toBeUndefined(); // always-on adaptive thinking on Opus 5.5
  });

  it("defaults to claude-opus-5-5 when ANTHROPIC_MODEL is unset", async () => {
    const { serverEnv } = await import("@/lib/env.server");
    if (!process.env.ANTHROPIC_MODEL) expect(serverEnv.anthropicModel).toBe("claude-opus-5-5");
  });

  it("rejects output that fails validation", async () => {
    expect(
      await failure({
        response: { stop_reason: "end_turn", parsed_output: { ...good, score: 140 } },
      }),
    ).toMatchObject({ status: 502 });
    expect(
      await failure({
        response: { stop_reason: "end_turn", parsed_output: { ...good, suggestions: ["one"] } },
      }),
    ).toBeInstanceOf(MatchError);
    expect(
      await failure({ response: { stop_reason: "end_turn", parsed_output: null } }),
    ).toMatchObject({ status: 502 });
  });

  it("maps refusals and truncated output", async () => {
    expect(
      await failure({ response: { stop_reason: "refusal", parsed_output: null } }),
    ).toMatchObject({ status: 422 });
    expect(
      await failure({ response: { stop_reason: "max_tokens", parsed_output: null } }),
    ).toMatchObject({ status: 502 });
  });

  it("maps SDK errors to user-facing statuses", async () => {
    expect(
      await failure({ error: new RateLimitError(429, undefined, "slow down", new Headers()) }),
    ).toMatchObject({ status: 503 });
    expect(
      await failure({ error: new BadRequestError(400, undefined, "bad model", new Headers()) }),
    ).toMatchObject({ status: 502 });
  });

  it("result schema enforces 0–100 and 3–5 suggestions", () => {
    expect(matchResultSchema.safeParse({ ...good, score: 72 }).success).toBe(true);
    expect(matchResultSchema.safeParse({ ...good, score: -1 }).success).toBe(false);
    expect(
      matchResultSchema.safeParse({
        ...good,
        score: 72,
        suggestions: Array(6).fill("Do this thing"),
      }).success,
    ).toBe(false);
  });
});
