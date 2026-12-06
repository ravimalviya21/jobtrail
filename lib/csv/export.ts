import Papa from "papaparse";

/**
 * Neutralises spreadsheet formula injection: a cell starting with = + - @ or a
 * control character is prefixed with a single quote, so Excel/Sheets treat it as text.
 * Plain negative numbers are left alone.
 */
export function safeCell(value: unknown): string {
  if (value === null || value === undefined) return "";
  if (Array.isArray(value)) return safeCell(value.join("; "));
  const s = String(value);
  if (/^[=+\-@\t\r]/.test(s) && !/^-\d+(\.\d+)?$/.test(s)) return `'${s}`;
  return s;
}

export type CsvColumn<T> = { header: string; value: (row: T) => unknown };

/** CSV text for a page of rows (header row only when `header` is true). CRLF line endings. */
export function toCsv<T>(rows: T[], columns: CsvColumn<T>[], header = true) {
  return Papa.unparse(
    {
      fields: columns.map((c) => c.header),
      data: rows.map((r) => columns.map((c) => safeCell(c.value(r)))),
    },
    { header, newline: "\r\n", quotes: false },
  );
}
