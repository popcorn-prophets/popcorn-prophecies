import { afterEach, expect, test, vi } from "vitest";
import {
  checkPages,
  comparePage,
  findSeasonReminders,
} from "../src/collect/watchlist.ts";
import { readLines } from "../src/lib/page.ts";
import type { State, WatchItem } from "../src/lib/schema.ts";
import { loadWatchlist } from "../src/lib/store.ts";

const item: WatchItem = {
  name: "AI Fest",
  url: "https://aifest.ph/",
  watch: true,
  opens: [5],
};
const makeState = (): State => ({ sent: {}, last_digest: null, pages: {} });

afterEach(() => vi.unstubAllGlobals());

test("the watchlist file is valid", () => {
  expect(loadWatchlist().length).toBeGreaterThan(0);
});

test.each([
  ["2027-04-16", 0],
  ["2027-04-17", 1],
  ["2027-05-31", 1],
  ["2027-06-01", 0],
])("season reminders on %s", (today, count) => {
  expect(findSeasonReminders([item], makeState(), today)).toHaveLength(count);
});

test("reminds once a year, including across new year", () => {
  const state = makeState();
  const january = { ...item, opens: [1] };
  const [reminder] = findSeasonReminders([january], state, "2026-12-29");
  expect(reminder!.month).toBe("2027-01");
  state.sent[reminder!.key] = "2026-12-29";
  expect(findSeasonReminders([january], state, "2027-01-10")).toEqual([]);
  expect(findSeasonReminders([january], state, "2027-12-29")).toHaveLength(1);
});

test("readLines keeps text and skips scripts and counters", () => {
  const html = `<body><script>var tracking = 1</script><nav><a>Home</a></nav>
    <p>Applications  open<br>on May 12</p><div>12:30:59</div></body>`;
  expect(readLines(html)).toEqual(["Applications open", "on May 12"]);
});

test("remembers old lines and waits a week between alerts", () => {
  const first = comparePage(
    item,
    ["Line one", "Line two"],
    undefined,
    "2027-01-01",
  )!;
  expect(
    comparePage(item, ["Line two"], first.snapshot, "2027-02-01"),
  ).toBeNull();
  const lines = ["Line one", "Line three"];
  expect(comparePage(item, lines, first.snapshot, "2027-01-05")).toBeNull();
  const change = comparePage(item, lines, first.snapshot, "2027-01-08")!;
  expect(change.newLines).toEqual(["Line three"]);
  expect(
    comparePage(item, ["Line two"], change.snapshot, "2027-03-01"),
  ).toBeNull();
});

test("the first visit is quiet, and a failing page only warns", async () => {
  const state = makeState();
  let body = "<p>Welcome to AI Fest</p>";
  vi.stubGlobal("fetch", async (url: string) =>
    url === item.url ? new Response(body) : new Response("", { status: 500 }),
  );
  const items = [item, { ...item, name: "Broken", url: "https://broken.org/" }];
  const first = await checkPages(items, state, "2027-01-01");
  expect(first.changes).toEqual([]);
  expect(first.warnings).toEqual(["Broken: broken.org returned 500"]);
  body += "<p>Applications are open</p>";
  const second = await checkPages(items, state, "2027-01-02");
  expect(second.changes[0]!.newLines).toEqual(["Applications are open"]);
});
