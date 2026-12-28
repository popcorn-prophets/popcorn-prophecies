import { createHash } from "node:crypto";
import { addDays, daysBetween } from "../lib/dates.ts";
import { fetchText } from "../lib/http.ts";
import { readLines } from "../lib/page.ts";
import type { PageSnapshot, State, WatchItem } from "../lib/schema.ts";

const LEAD_DAYS = 14;
const QUIET_DAYS = 7;
const MAX_LINES = 3000;

export type PageChange = {
  item: WatchItem;
  newLines: string[];
  /** Save this once the alert is sent. */
  snapshot: PageSnapshot;
};
export type SeasonReminder = { item: WatchItem; month: string; key: string };

/** Lists events whose usual registration month is near or has begun. */
export function findSeasonReminders(
  items: WatchItem[],
  state: State,
  today: string,
): SeasonReminder[] {
  const months = new Set([
    today.slice(0, 7),
    addDays(today, LEAD_DAYS).slice(0, 7),
  ]);
  return items.flatMap((item) =>
    [...months]
      .filter((month) => item.opens.includes(Number(month.slice(5))))
      .map((month) => ({ item, month, key: `opens:${item.name}:${month}` }))
      .filter(({ key }) => !(key in state.sent)),
  );
}

const hash = (line: string) =>
  createHash("sha256").update(line).digest("hex").slice(0, 12);

/**
 * Compares a page with the lines seen before. Old lines are remembered, so
 * content that rotates doesn't alert each time it returns.
 */
export function comparePage(
  item: WatchItem,
  lines: string[],
  previous: PageSnapshot | undefined,
  today: string,
): PageChange | null {
  const seen = new Set(previous?.lines);
  const newLines = lines.filter((line) => !seen.has(hash(line)));
  if (!newLines.length) return null;
  // Wait instead of dropping the change, so it's reported on a later run.
  if (previous && daysBetween(previous.changed, today) < QUIET_DAYS)
    return null;
  return {
    item,
    newLines,
    snapshot: {
      lines: [...seen, ...newLines.map(hash)].slice(-MAX_LINES),
      changed: today,
    },
  };
}

export async function checkPages(
  items: WatchItem[],
  state: State,
  today: string,
) {
  const changes: PageChange[] = [];
  const warnings: string[] = [];
  await Promise.all(
    items.map(async (item) => {
      if (!item.url || !item.watch) return;
      try {
        const lines = readLines(await fetchText(item.url));
        if (!lines.length) throw new Error("the page has no readable text");
        const previous = state.pages[item.url];
        const change = comparePage(item, lines, previous, today);
        // The first visit is only a baseline. Let changes alert from tomorrow.
        if (change && !previous) {
          change.snapshot.changed = addDays(today, -QUIET_DAYS);
          state.pages[item.url] = change.snapshot;
        } else if (change) changes.push(change);
      } catch (error) {
        warnings.push(`${item.name}: ${(error as Error).message}`);
      }
    }),
  );
  return { changes, warnings };
}
