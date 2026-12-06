import { z } from "zod";

/**
 * Field helpers shared by every form schema. Each one *preprocesses* raw form
 * values (empty strings, comma lists, numeric strings) and is idempotent, so
 * the same schema validates the browser form and re-validates on the server.
 */

const blankToNull = (v: unknown) =>
  v === undefined || v === null || (typeof v === "string" && v.trim() === "") ? null : v;

export const requiredText = (label: string, max = 200) =>
  z
    .string({ error: `${label} is required` })
    .trim()
    .min(1, `${label} is required`)
    .max(max, `${label} must be at most ${max} characters`);

export const optionalText = (max = 5000) =>
  z.preprocess(
    blankToNull,
    z.string().trim().max(max, `Must be at most ${max} characters`).nullable(),
  );

/** Accepts "example.com" and adds https:// so users don't have to. */
export const optionalUrl = z.preprocess(
  (v) => {
    const b = blankToNull(v);
    if (typeof b !== "string") return b;
    const s = b.trim();
    return /^https?:\/\//i.test(s) ? s : `https://${s}`;
  },
  z
    .url({ protocol: /^https?$/, error: "Enter a valid URL" })
    .max(2000)
    .nullable(),
);

export const optionalEmail = z.preprocess((v) => {
  const b = blankToNull(v);
  return typeof b === "string" ? b.trim().toLowerCase() : b;
}, z.email("Enter a valid email").nullable());

export const optionalDate = z.preprocess(
  blankToNull,
  z.iso.date({ error: "Enter a valid date" }).nullable(),
);

/** ISO timestamp (with offset) or null. Forms convert datetime-local to ISO first. */
export const optionalDateTime = z.preprocess(
  blankToNull,
  z.iso.datetime({ offset: true, error: "Enter a valid date and time" }).nullable(),
);

/** `<input type="datetime-local">` value (no offset), used only by client-side form schemas. */
export const optionalLocalDateTime = z.preprocess(
  blankToNull,
  z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?$/, "Enter a valid date and time")
    .nullable(),
);

export const optionalNumber = (opts: { min?: number; max?: number; int?: boolean } = {}) =>
  z.preprocess(
    (v) => {
      const b = blankToNull(v);
      if (typeof b === "string") {
        const n = Number(b.replace(/[,_\s]/g, ""));
        return Number.isFinite(n) ? n : b;
      }
      return b;
    },
    (() => {
      let n = z.number({ error: "Enter a number" });
      if (opts.int) n = n.int("Enter a whole number");
      if (opts.min !== undefined) n = n.min(opts.min, `Must be at least ${opts.min}`);
      if (opts.max !== undefined) n = n.max(opts.max, `Must be at most ${opts.max}`);
      return n.nullable();
    })(),
  );

/** "a, b, c" or ["a","b"] → ["a","b","c"], trimmed, de-duplicated (case-insensitive). */
export const stringList = (maxItems = 30, maxLen = 80) =>
  z.preprocess(
    (v) => {
      const arr = typeof v === "string" ? v.split(",") : Array.isArray(v) ? v : [];
      const seen = new Set<string>();
      const out: string[] = [];
      for (const raw of arr) {
        if (typeof raw !== "string") continue;
        const s = raw.trim();
        if (!s || seen.has(s.toLowerCase())) continue;
        seen.add(s.toLowerCase());
        out.push(s);
      }
      return out;
    },
    z.array(z.string().max(maxLen, `Each item must be at most ${maxLen} characters`)).max(maxItems),
  );

export const uuid = z.uuid("Invalid id");

/** Select controls use "" or "none" for "no value". */
export const optionalUuid = z.preprocess(
  (v) => (v === "" || v === "none" || v === undefined ? null : v),
  z.uuid("Invalid id").nullable(),
);

export const optionalEnum = <T extends readonly [string, ...string[]]>(values: T) =>
  z.preprocess(
    (v) => (v === "" || v === "none" || v === undefined ? null : v),
    z.enum(values).nullable(),
  );

export const idSchema = z.object({ id: uuid });
export const idsSchema = z.object({
  ids: z.array(uuid).min(1, "Select at least one row").max(500),
});
