import { addDays, daysBetween } from "./dates.ts";
import type { Config, Event } from "./schema.ts";

export type Place = "online" | "local" | "domestic" | "abroad" | null;
export type Evaluation = {
  score: number;
  reasons: { label: string; points: number }[];
  /** Why we can't join. Empty if we can, as far as we know. */
  excluded: string[];
  place: Place;
};

const SHORT_EVENT_DAYS = 7;

/** Matches whole words, so that "AI" doesn't match "Taiwan". */
function mentions(text: string, terms: string[]): string | undefined {
  return terms.find((term) => {
    const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    return new RegExp(
      `(?<![\\p{L}\\p{N}])${escaped}(?![\\p{L}\\p{N}])`,
      "iu",
    ).test(text);
  });
}

/** The last day we can act: the deadline, or else when the event starts or ends. */
export const actBy = (event: Event): string | null =>
  event.deadline ?? event.start ?? event.end;

export function getPlace(event: Event, config: Config): Place {
  if (event.mode === "online") return "online";
  const { local, domestic } = config.location;
  if (event.location && mentions(event.location, local)) return "local";
  if (event.mode === "hybrid") return "online";
  if (!event.location) return null;
  if (mentions(event.location, domestic)) return "domestic";
  // A teammate may name a venue we don't recognize, so don't assume it's abroad.
  return event.issue ? null : "abroad";
}

function findExclusions(
  event: Event,
  config: Config,
  today: string,
  place: Place,
): string[] {
  const reasons: string[] = [];
  const last = actBy(event);
  if (last && last < today) reasons.push("Deadline passed");
  if (event.audience && !config.team.audiences.includes(event.audience)) {
    reasons.push(`Only for ${event.audience.replace("_", " ")}`);
  }
  if (event.min_age !== null && event.min_age > config.team.min_age) {
    reasons.push(`Minimum age is ${event.min_age}`);
  }
  if (
    config.location.travel === "exclude" &&
    (place === "domestic" || place === "abroad")
  ) {
    reasons.push("Needs travel");
  }
  const start = event.start;
  const end = event.end ?? start;
  if (start && end && daysBetween(start, end) < SHORT_EVENT_DAYS) {
    const clash = config.unavailable.find(
      (week) => start <= week.end && end >= week.start,
    );
    if (clash) reasons.push(`Overlaps ${clash.name}`);
  }
  return reasons;
}

export function evaluate(
  event: Event,
  config: Config,
  today: string,
): Evaluation {
  const { scoring, topics } = config;
  const place = getPlace(event, config);
  const reasons: Evaluation["reasons"] = [];
  const add = (label: string, points: number) =>
    reasons.push({ label, points });

  if (place === "local") add("Nearby", scoring.local);
  if (place === "online") add("Online", scoring.online);
  if (place === "domestic") add("In the country", scoring.domestic);
  if (place === "abroad") add("Abroad", scoring.abroad);
  if (event.travel_funded && (place === "domestic" || place === "abroad")) {
    add("Funded travel", scoring.travel_funded);
  }
  const text = [event.title, ...event.topics].join("\n");
  const preferred = mentions(text, topics.prefer);
  if (preferred) add(preferred, scoring.preferred_topic);
  const avoided = mentions(text, topics.avoid);
  if (avoided) add(avoided, scoring.avoided_topic);
  if (event.prize) add("Has prizes", scoring.prize);
  if (event.issue) add("Suggested by a teammate", scoring.submitted);

  return {
    score: reasons.reduce((total, { points }) => total + points, 0),
    reasons,
    excluded: findExclusions(event, config, today, place),
    place,
  };
}

/** Drops events that ended over 60 days ago, unless we tracked them. */
export function isStale(event: Event, today: string, tracked: boolean) {
  const last = [event.deadline, event.start, event.end]
    .filter((date) => date !== null)
    .sort()
    .at(-1);
  // Without any date, fall back to a year after we found it.
  const expiry = last ? addDays(last, 60) : addDays(event.first_seen, 365);
  return !tracked && expiry < today;
}
