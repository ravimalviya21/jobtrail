import { z } from "zod";
import { requiredText } from "@/lib/validations/common";

export const savedViewSchema = z.object({
  name: requiredText("Name", 80),
  page: z.enum(["companies", "applications", "pipeline"]),
  // Stored verbatim; re-validated by parseFilters whenever it's applied.
  params: z.record(z.string(), z.union([z.string(), z.array(z.string())])),
});
