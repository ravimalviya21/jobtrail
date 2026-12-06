/** Escapes LIKE wildcards so user input matches literally. */
export function escapeLike(value: string) {
  return value.replace(/[\\%_]/g, (c) => `\\${c}`);
}

/** Strips characters that would break a PostgREST `or=(...)` expression. */
export function sanitizeOrTerm(value: string) {
  return value.replace(/[,()"'\\*:]/g, " ").trim();
}

/** Quotes a value for use inside a PostgREST filter list: "a, b" → "\"a, b\"" */
export function pgQuote(value: string) {
  return `"${value.replace(/\\/g, "\\\\").replace(/"/g, '\\"')}"`;
}

/** Postgres array literal for `ov`/`cs` filters, with every element quoted. */
export function pgArray(values: string[]) {
  return `{${values.map(pgQuote).join(",")}}`;
}

/** List literal for `in.(...)` inside an `or` expression. */
export function pgList(values: string[]) {
  return `(${values.map(pgQuote).join(",")})`;
}
