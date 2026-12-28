import { daysBetween } from "./dates.ts";
import type { Collected, Event } from "./schema.ts";

const TRACKING_PARAMS = /^(utm_|ref$|ref_|fbclid$|gclid$|mc_)/i;

/** A form of the URL that is equal for links to the same page. */
export function urlKey(url: string): string {
  const { hostname, pathname, searchParams } = new URL(url);
  for (const name of [...searchParams.keys()]) {
    if (TRACKING_PARAMS.test(name)) searchParams.delete(name);
  }
  searchParams.sort();
  const query = searchParams.size ? `?${searchParams}` : "";
  return hostname.replace(/^www\./, "") + pathname.replace(/\/+$/, "") + query;
}

const titleKey = (title: string) =>
  title.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "");

function isSameEvent(a: Collected, b: Collected): boolean {
  if (a.id === b.id || urlKey(a.url) === urlKey(b.url)) return true;
  if (titleKey(a.title) !== titleKey(b.title)) return false;
  const near = (x: string | null, y: string | null) =>
    x !== null && y !== null && Math.abs(daysBetween(x, y)) <= 3;
  return (
    near(a.start, b.start) || near(a.end, b.end) || near(a.deadline, b.deadline)
  );
}

/** Copies `top` over `base`, except where `top` is unknown. */
function overlay<T extends Collected>(base: T, top: Partial<Collected>): T {
  const known = Object.entries(top).filter(([, value]) =>
    Array.isArray(value) ? value.length > 0 : value !== null,
  );
  return { ...base, ...Object.fromEntries(known) };
}

/**
 * Adds newly collected events to the saved ones. An event keeps its first ID,
 * since `tracking.yml` refers to it. Values from a teammate win over a source's.
 */
export function mergeEvents(
  saved: Event[],
  collected: Collected[],
  today: string,
): Event[] {
  const events = [...saved];
  // Submissions go last so that they apply on top of the sources.
  const ordered = [...collected].sort(
    (a, b) => Number(a.issue !== null) - Number(b.issue !== null),
  );
  for (const fresh of ordered) {
    const exact = events.findIndex((event) => event.id === fresh.id);
    const index =
      exact >= 0
        ? exact
        : events.findIndex((event) => isSameEvent(event, fresh));
    const match = events[index];
    if (!match) {
      events.push({ ...fresh, first_seen: today });
      continue;
    }
    const freshWins =
      fresh.issue !== null || (match.id === fresh.id && match.issue === null);
    const merged = freshWins
      ? overlay(match, fresh)
      : { ...overlay({ ...fresh, first_seen: match.first_seen }, match) };
    events[index] = {
      ...merged,
      id: match.id,
      source: match.source,
      first_seen: match.first_seen,
    };
  }
  return events;
}

/** Withdraws submissions. Events that a source also lists stay. */
export function removeSubmissions(events: Event[], issues: number[]): Event[] {
  return events
    .filter((e) => !(e.source === "submission" && issues.includes(e.issue!)))
    .map((e) => (issues.includes(e.issue!) ? { ...e, issue: null } : e));
}
