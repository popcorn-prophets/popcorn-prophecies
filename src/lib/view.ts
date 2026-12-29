import { daysBetween, toLocalDate } from "./dates.ts";
import { describePlace, describeWhen } from "./format.ts";
import { toEntries, toGoogleUrl } from "./ics.ts";
import { actBy, evaluate } from "./score.ts";
import {
  loadConfig,
  loadEvents,
  loadTracking,
  loadWatchlist,
} from "./store.ts";

/** Everything the site shows, scored as of the build date. */
export function loadView() {
  const config = loadConfig();
  const tracking = loadTracking();
  const today = toLocalDate(new Date(), config.location.timezone);
  const host = new URL(config.site.url).hostname;
  const items = loadEvents()
    .map((event) => {
      const result = evaluate(event, config, today);
      const status = tracking[event.id] ?? null;
      const date = actBy(event);
      const followed = status !== null && status !== "skipped";
      const last = event.end ?? event.start ?? date;
      return {
        event,
        result,
        status,
        date,
        entries: toEntries(event, host),
        /** A strong match, or one we follow. */
        picked:
          followed ||
          (status === null &&
            !result.excluded.length &&
            result.score >= config.scoring.alert_threshold),
        // After we register, a passed deadline no longer matters.
        hidden:
          result.excluded.length > 0 &&
          !(followed && (last === null || last >= today)),
      };
    })
    .sort(
      (a, b) =>
        (a.date ?? "9").localeCompare(b.date ?? "9") ||
        b.result.score - a.result.score,
    );
  // Soonest registration first, and those without a known month last.
  const thisMonth = Number(today.slice(5, 7));
  const yearly = loadWatchlist()
    .map((item) => {
      const waits = item.opens.map((month) => (month - thisMonth + 12) % 12);
      return { ...item, wait: waits.length ? Math.min(...waits) : null };
    })
    .sort((a, b) => (a.wait ?? 99) - (b.wait ?? 99));
  return { config, today, items, yearly };
}
export type ViewItem = ReturnType<typeof loadView>["items"][number];

const TYPES = { hackathon: "Hackathon", ctf: "CTF", contest: "Contest" };

/** What the browser needs to show an event. */
export function toCard(item: ViewItem, today: string) {
  const { event, result, status, date, entries, picked, hidden } = item;
  const left = date ? daysBetween(today, date) : null;
  return {
    id: event.id,
    title: event.title,
    url: event.url,
    date,
    dateLabel: event.deadline ? "Deadline" : event.start ? "Starts" : "Ends",
    when: describeWhen(event, today),
    soon: left !== null && left >= 0 && left <= 7,
    type: event.type as string,
    typeLabel: TYPES[event.type],
    mode: event.mode ?? "",
    place: result.place ?? "unknown",
    placeLabel: describePlace(event),
    status: status ?? "none",
    // CTFtime only tells us that prizes exist.
    prize: event.prize === "See event page" ? "Has prizes" : event.prize,
    picked,
    hidden,
    excluded: result.excluded,
    score: result.score,
    reasons: result.reasons,
    audience: event.audience?.replace("_", " ") ?? event.eligibility,
    teamSize: event.team_size,
    fee: event.fee,
    topics: event.topics,
    issue: event.issue,
    googleUrls: entries.map(toGoogleUrl),
    search: [event.title, event.location, ...event.topics]
      .join(" ")
      .toLowerCase(),
  };
}
export type EventCard = ReturnType<typeof toCard>;
export type YearlyEvent = ReturnType<typeof loadView>["yearly"][number];
