import { z } from "zod";
import { COMPANY_PRIORITIES, COMPANY_SIZES } from "@/lib/constants";
import {
  optionalEnum,
  optionalText,
  optionalUrl,
  requiredText,
  stringList,
  uuid,
} from "@/lib/validations/common";

export const companySchema = z.object({
  name: requiredText("Company name", 200),
  website: optionalUrl,
  domain_industry: optionalText(100),
  size: optionalEnum(COMPANY_SIZES),
  locations: stringList(20, 100),
  hq_location: optionalText(100),
  priority: z.enum(COMPANY_PRIORITIES).default("medium"),
  tags: stringList(30, 40),
  notes: optionalText(10000),
  linkedin_url: optionalUrl,
});

export const updateCompanySchema = companySchema.extend({ id: uuid });

export type CompanyInput = z.output<typeof companySchema>;
