import { z } from "zod";

/** Shape the model is asked to produce (kept simple for structured outputs). */
export const matchOutputSchema = z.object({
  score: z.number().describe("Overall fit from 0 (no fit) to 100 (excellent fit), as an integer"),
  summary: z.string().describe("One paragraph (3–5 sentences) explaining the score"),
  matched_skills: z
    .array(z.string())
    .describe("Skills/requirements from the JD that the resume clearly shows"),
  missing_skills: z.array(z.string()).describe("Important JD requirements the resume doesn't show"),
  suggestions: z
    .array(z.string())
    .describe("3 to 5 concrete, specific edits to the resume for this job"),
});

const skill = z.string().trim().min(1).max(120);

/** Stricter check applied to the parsed output before anything is saved. */
export const matchResultSchema = z.object({
  score: z.number().int("Score must be a whole number").min(0).max(100),
  summary: z.string().trim().min(20, "Summary too short").max(3000),
  matched_skills: z.array(skill).max(40),
  missing_skills: z.array(skill).max(40),
  suggestions: z
    .array(z.string().trim().min(5).max(600))
    .min(3, "Expected 3–5 suggestions")
    .max(5, "Expected 3–5 suggestions"),
});

export type MatchResult = z.output<typeof matchResultSchema>;

export const matchRequestSchema = z.object({
  application_id: z.uuid(),
  resume_version_id: z.uuid(),
});

export const AI_DAILY_LIMIT = 20;
