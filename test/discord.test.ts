import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { afterEach, expect, test } from "vitest";
import { sendMessage } from "../src/notify/discord.ts";

let server: Server | undefined;
afterEach(() => void server?.close());

/** Starts a fake webhook that answers with each status in turn. */
async function fakeWebhook(statuses: number[]) {
  const bodies: Record<string, unknown>[] = [];
  server = createServer((request, response) => {
    let body = "";
    request.on("data", (part) => (body += part));
    request.on("end", () => {
      bodies.push(JSON.parse(body));
      response.writeHead(statuses[bodies.length - 1]!, {
        "Retry-After": "0.05",
      });
      response.end("{}");
    });
  });
  await new Promise<void>((resolve) => server!.listen(0, resolve));
  const { port } = server.address() as AddressInfo;
  return { url: `http://127.0.0.1:${port}/secret-token`, bodies };
}

test("retries when rate limited, and blocks mentions", async () => {
  const { url, bodies } = await fakeWebhook([429, 200]);
  await sendMessage(url, { content: "@everyone" });
  expect(bodies).toHaveLength(2);
  expect(bodies[1]).toMatchObject({ allowed_mentions: { parse: [] } });
});

test("fails without retrying a rejected message, and hides the URL", async () => {
  const { url, bodies } = await fakeWebhook([400]);
  const error = await sendMessage(url, { content: "x" }).catch((e: Error) => e);
  expect(String(error)).toContain("400");
  expect(String(error)).not.toContain("secret-token");
  expect(bodies).toHaveLength(1);
});
