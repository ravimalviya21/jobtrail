import { z } from "zod";
import { optionalText } from "@/lib/validations/common";

export const profileSchema = z.object({
  full_name: optionalText(100),
  followup_days: z.coerce
    .number({ error: "Enter a number of days" })
    .int("Whole days only")
    .min(1, "At least 1 day")
    .max(90, "At most 90 days"),
});

export const deleteAccountSchema = z.object({
  confirm: z.literal("DELETE", { error: "Type DELETE to confirm" }),
});
