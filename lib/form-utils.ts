import type { FieldErrors, FieldValues, Path, UseFormSetError } from "react-hook-form";

/** Error message for a field, whatever its (possibly unknown) value type. */
export function errorOf<T extends FieldValues>(errors: FieldErrors<T>, name: string) {
  const e = (errors as Record<string, { message?: unknown } | undefined>)[name];
  return typeof e?.message === "string" ? e.message : undefined;
}

/** Copies server-side Zod field errors onto the form. */
export function applyFieldErrors<T extends FieldValues>(
  setError: UseFormSetError<T>,
  fieldErrors?: Record<string, string[] | undefined>,
) {
  if (!fieldErrors) return;
  for (const [name, messages] of Object.entries(fieldErrors)) {
    if (messages?.[0]) setError(name as Path<T>, { type: "server", message: messages[0] });
  }
}

/** "a, b" for array values shown in a text input. */
export const joinList = (v: string[] | null | undefined) => (v ?? []).join(", ");

/** `<input type="datetime-local">` value (local time) for an ISO timestamp. */
export function toDateTimeLocal(iso: string | null | undefined) {
  if (!iso) return "";
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** ISO timestamp (with offset) from a datetime-local value interpreted in the browser's timezone. */
export function fromDateTimeLocal(value: string | null | undefined) {
  if (!value) return null;
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}
