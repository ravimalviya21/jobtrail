import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { serverEnv } from "@/lib/env.server";

/** An AI failure with the HTTP status the route should return and a user-facing message. */
export class AiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

/** The part of the SDK client the AI features use; tests inject a fake. */
export type ParseClient = Pick<Anthropic, "messages">;

let client: Anthropic | null = null;
export function getAnthropic(): ParseClient {
  client ??= new Anthropic({ apiKey: serverEnv.anthropicApiKey, maxRetries: 2, timeout: 110_000 });
  return client;
}

/** Maps SDK errors to AiError; rethrows anything else. */
export function toAiError(error: unknown): never {
  if (error instanceof Anthropic.RateLimitError) {
    throw new AiError("The AI service is busy. Please try again in a minute.", 503);
  }
  if (
    error instanceof Anthropic.AuthenticationError ||
    error instanceof Anthropic.PermissionDeniedError
  ) {
    console.error("[ai] auth", error.status, error.message);
    throw new AiError("AI is misconfigured on the server.", 503);
  }
  if (error instanceof Anthropic.BadRequestError || error instanceof Anthropic.NotFoundError) {
    console.error("[ai] bad request", error.status, error.message);
    throw new AiError("The AI request was rejected. Check ANTHROPIC_MODEL on the server.", 502);
  }
  if (error instanceof Anthropic.APIConnectionTimeoutError) {
    throw new AiError("The AI service took too long. Please try again.", 504);
  }
  if (error instanceof Anthropic.APIError) {
    console.error("[ai] api error", error.status, error.message);
    throw new AiError("The AI service had a problem. Please try again.", 502);
  }
  throw error;
}

/** Shared checks on a parsed response's stop reason. */
export function checkStopReason(stopReason: string | null | undefined) {
  if (stopReason === "refusal") throw new AiError("The AI declined to analyse this content.", 422);
  if (stopReason === "max_tokens") {
    throw new AiError("The AI response was cut off. Please try again.", 502);
  }
}
