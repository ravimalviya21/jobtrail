import "server-only";
import { extractText, getDocumentProxy } from "unpdf";

const MAX_CHARS = 100_000;

/** Pulls plain text out of a PDF for AI matching. Returns null if it can't. */
export async function extractPdfText(bytes: Uint8Array): Promise<string | null> {
  try {
    const pdf = await getDocumentProxy(new Uint8Array(bytes));
    const { text } = await extractText(pdf, { mergePages: true });
    const clean = text
      .replace(/[ \t ]+/g, " ")
      .replace(/\s*\n\s*/g, "\n")
      .replace(/\n{3,}/g, "\n\n")
      .trim()
      .slice(0, MAX_CHARS);
    return clean.length > 0 ? clean : null;
  } catch (error) {
    console.error("[pdf] text extraction failed", error);
    return null;
  }
}
