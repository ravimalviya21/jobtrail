import "server-only";

export const DEFAULT_ANTHROPIC_MODEL = "claude-opus-5-5";

export const serverEnv = {
  serviceRoleKey: process.env.SUPABASE_SERVICE_ROLE_KEY ?? "",
  anthropicApiKey: process.env.ANTHROPIC_API_KEY ?? "",
  anthropicModel: process.env.ANTHROPIC_MODEL || DEFAULT_ANTHROPIC_MODEL,
};

export function isAiConfigured() {
  return serverEnv.anthropicApiKey.length > 0;
}
