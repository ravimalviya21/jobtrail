import { z } from "zod";
import { CONTACT_ROLES } from "@/lib/constants";
import {
  optionalDate,
  optionalEmail,
  optionalText,
  optionalUrl,
  optionalUuid,
  requiredText,
  uuid,
} from "@/lib/validations/common";

export const contactSchema = z.object({
  name: requiredText("Name", 200),
  company_id: optionalUuid,
  role: z.enum(CONTACT_ROLES).default("other"),
  email: optionalEmail,
  phone: optionalText(50),
  linkedin_url: optionalUrl,
  notes: optionalText(10000),
  last_contacted_on: optionalDate,
});

export const updateContactSchema = contactSchema.extend({ id: uuid });

export const linkContactSchema = z.object({
  application_id: uuid,
  contact_id: uuid,
  is_referrer: z.boolean().default(false),
});

export const unlinkContactSchema = z.object({ application_id: uuid, contact_id: uuid });

export const markContactedSchema = z.object({
  id: uuid,
  on: z.iso.date({ error: "Enter a valid date" }),
});

export type ContactInput = z.output<typeof contactSchema>;
