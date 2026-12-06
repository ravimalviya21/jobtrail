import { z } from "zod";
import { INTERVIEW_MODES, INTERVIEW_OUTCOMES, ROUND_TYPES } from "@/lib/constants";
import {
  optionalDateTime,
  optionalEnum,
  optionalLocalDateTime,
  optionalNumber,
  optionalText,
  optionalUrl,
  uuid,
} from "@/lib/validations/common";

export const interviewSchema = z.object({
  application_id: uuid,
  round_number: optionalNumber({ min: 1, max: 50, int: true }).transform((v) => v ?? 1),
  round_type: z.enum(ROUND_TYPES).default("other"),
  scheduled_at: optionalDateTime,
  duration_mins: optionalNumber({ min: 5, max: 1440, int: true }),
  mode: optionalEnum(INTERVIEW_MODES),
  meeting_link: optionalUrl,
  interviewer_names: optionalText(500),
  outcome: z.enum(INTERVIEW_OUTCOMES).default("pending"),
  feedback: optionalText(10000),
  notes: optionalText(10000),
});

/** Browser form: scheduled_at is a local datetime-local string, converted to ISO before sending. */
export const interviewFormSchema = interviewSchema.extend({ scheduled_at: optionalLocalDateTime });

export const updateInterviewSchema = interviewSchema
  .omit({ application_id: true })
  .extend({ id: uuid });

export const interviewOutcomeSchema = z.object({ id: uuid, outcome: z.enum(INTERVIEW_OUTCOMES) });

export type InterviewInput = z.output<typeof interviewSchema>;
