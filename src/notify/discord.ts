export type Embed = {
  title: string;
  url?: string;
  description?: string;
  color?: number;
};
export type Message = { content?: string; embeds?: Embed[] };

/** Limits set by Discord. */
const MAX_CONTENT = 2000;
const MAX_TITLE = 256;
const MAX_ATTEMPTS = 4;

/** Keeps event text from being read as Discord formatting. */
export const escapeText = (text: string) =>
  text.replace(/[\\*_~`|<>[\]]/g, "\\$&");

export const truncate = (text: string, max: number) =>
  text.length > max ? text.slice(0, max - 1) + "…" : text;

export async function sendMessage(webhookUrl: string, message: Message) {
  const body = JSON.stringify({
    ...message,
    content: message.content && truncate(message.content, MAX_CONTENT),
    embeds: message.embeds?.map((embed) => ({
      ...embed,
      title: truncate(embed.title, MAX_TITLE),
    })),
    // Event text comes from other sites, so never let it ping anyone.
    allowed_mentions: { parse: [] },
  });
  const url = new URL(webhookUrl);
  url.searchParams.set("wait", "true");
  for (let attempt = 1; ; attempt++) {
    // Errors must not include the URL, which works like a password.
    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body,
      signal: AbortSignal.timeout(20_000),
    }).catch(() => null);
    if (response?.ok) return;
    const retryable =
      !response || response.status === 429 || response.status >= 500;
    if (!retryable || attempt === MAX_ATTEMPTS) {
      throw new Error(`Discord returned ${response?.status ?? "no response"}`);
    }
    const wait = Number(response?.headers.get("retry-after")) || attempt;
    await new Promise((resolve) =>
      setTimeout(resolve, Math.min(wait, 60) * 1000),
    );
  }
}
