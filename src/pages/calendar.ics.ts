import type { APIRoute } from "astro";
import { toCalendar, type Entry } from "../lib/ics.ts";
import { loadView, type ViewItem } from "../lib/view.ts";

/** Lists the deadline, and the event itself unless it's just the entry period. */
function toEntries({ event }: ViewItem, host: string): Entry[] {
  const { id, title, url, deadline, start } = event;
  const end = event.end ?? start;
  const entries: Entry[] = [];
  if (deadline) {
    entries.push({
      uid: `${id}-deadline@${host}`,
      title: `Deadline: ${title}`,
      start: deadline,
      end: deadline,
      url,
    });
  }
  if (start && end && start <= end && !(deadline && deadline > start)) {
    entries.push({ uid: `${id}@${host}`, title, start, end, url });
  }
  return entries;
}

export const GET: APIRoute = () => {
  const { config, items } = loadView();
  const host = new URL(config.site.url).hostname;
  const wanted = items.filter(({ result, status }) =>
    status
      ? status !== "skipped"
      : !result.excluded.length &&
        result.score >= config.scoring.alert_threshold,
  );
  return new Response(
    toCalendar(
      "Popcorn Prophecies",
      wanted.flatMap((item) => toEntries(item, host)),
      new Date(),
    ),
    { headers: { "Content-Type": "text/calendar; charset=utf-8" } },
  );
};
