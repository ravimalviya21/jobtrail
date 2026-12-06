import { z } from "zod";
import {
  optionalText,
  optionalUrl,
  requiredText,
  stringList,
  uuid,
} from "@/lib/validations/common";

export const MAX_RESUME_BYTES = 5 * 1024 * 1024;

const checkbox = z.preprocess((v) => v === true || v === "on" || v === "true", z.boolean());

/** Text fields of the resume form (the PDF arrives separately as a File). */
export const resumeFieldsSchema = z.object({
  name: requiredText("Name", 120),
  description: optionalText(2000),
  tags: stringList(20, 40),
  external_url: optionalUrl,
  is_default: checkbox,
  /** Manually pasted resume text (used for AI matching when there's no PDF). */
  resume_text: optionalText(100_000),
});

export const updateResumeFieldsSchema = resumeFieldsSchema.extend({
  id: uuid,
  remove_file: checkbox,
});

export type FileCheck = { ok: true } | { ok: false; error: string };

/** Validates an uploaded resume: PDF only (by type, extension and magic bytes), ≤ 5 MB. */
export function checkResumeFile(
  file: { name: string; type: string; size: number },
  head?: Uint8Array,
): FileCheck {
  if (file.size === 0) return { ok: false, error: "The file is empty." };
  if (file.size > MAX_RESUME_BYTES) return { ok: false, error: "PDFs must be 5 MB or smaller." };
  const looksPdf = file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf");
  if (!looksPdf) return { ok: false, error: "Only PDF files are accepted." };
  if (head && !(head[0] === 0x25 && head[1] === 0x50 && head[2] === 0x44 && head[3] === 0x46)) {
    return { ok: false, error: "That file isn't a valid PDF." };
  }
  return { ok: true };
}

/** Storage-safe file name that keeps the .pdf extension. */
export function safePdfName(name: string) {
  const base = name
    .replace(/\.pdf$/i, "")
    .normalize("NFKD")
    .replace(/[^a-zA-Z0-9._-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
  return `${base || "resume"}.pdf`;
}
