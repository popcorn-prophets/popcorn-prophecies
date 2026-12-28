const TIMEOUT_MS = 20_000;
const MAX_BYTES = 3_000_000;

/** Fetches text, giving up on slow or very large responses. */
export async function fetchText(
  url: string,
  headers: Record<string, string> = {},
): Promise<string> {
  const response = await fetch(url, {
    signal: AbortSignal.timeout(TIMEOUT_MS),
    headers: {
      "User-Agent": "Mozilla/5.0 (compatible; EventFinder/1.0)",
      ...headers,
    },
  });
  if (!response.ok) {
    await response.body?.cancel();
    throw new Error(`${new URL(url).hostname} returned ${response.status}`);
  }
  const chunks: Uint8Array[] = [];
  let size = 0;
  for await (const chunk of response.body ?? []) {
    size += chunk.length;
    if (size > MAX_BYTES) throw new Error(`${url} is too large`);
    chunks.push(chunk);
  }
  return Buffer.concat(chunks).toString("utf8");
}

export const fetchJson = async (
  url: string,
  headers?: Record<string, string>,
) => JSON.parse(await fetchText(url, headers)) as unknown;
