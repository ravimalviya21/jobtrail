/** Reads auth emails captured by the local Supabase stack's Mailpit. */
const MAILPIT = process.env.MAILPIT_URL ?? "http://127.0.0.1:54324";

type Summary = { ID: string; To: { Address: string }[]; Subject: string };

export async function waitForLink(to: string, opts: { timeoutMs?: number; match?: RegExp } = {}) {
  const deadline = Date.now() + (opts.timeoutMs ?? 30_000);
  while (Date.now() < deadline) {
    const res = await fetch(`${MAILPIT}/api/v1/search?query=${encodeURIComponent(`to:"${to}"`)}`);
    if (res.ok) {
      const { messages } = (await res.json()) as { messages: Summary[] };
      if (messages.length) {
        const msg = (await (await fetch(`${MAILPIT}/api/v1/message/${messages[0].ID}`)).json()) as {
          HTML: string;
          Text: string;
        };
        const body = `${msg.HTML}\n${msg.Text}`.replace(/&amp;/g, "&");
        const link = body.match(
          opts.match ?? /https?:\/\/[^\s"'<>]+\/auth\/v1\/verify[^\s"'<>]*/,
        )?.[0];
        if (link) return link;
      }
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error(`No email with a link arrived for ${to}`);
}
