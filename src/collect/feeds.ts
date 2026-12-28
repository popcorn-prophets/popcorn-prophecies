import { createHash } from "node:crypto";
import { addDays, isDate, toLocalDate } from "../lib/dates.ts";
import { fetchText } from "../lib/http.ts";
import type { Collected, Config } from "../lib/schema.ts";
import { mentions } from "../lib/text.ts";

type Property = { params: string; value: string };
type Entry = Map<string, Property>;

const unescapeText = (text: string) =>
  text.replace(/\\([\\;,nN])/g, (_, c: string) => (/n/i.test(c) ? "\n" : c));

/** Reads the events of an iCal file. Repeat rules are ignored. */
export function parseCalendar(text: string): Entry[] {
  const entries: Entry[] = [];
  let entry: Entry | null = null;
  let nested = 0;
  // Long lines continue on the next line after a space or tab.
  for (const line of text.replace(/\r?\n[ \t]/g, "").split(/\r?\n/)) {
    if (line === "BEGIN:VEVENT") {
      entry = new Map();
    } else if (line === "END:VEVENT") {
      if (entry) entries.push(entry);
      entry = null;
    } else if (line.startsWith("BEGIN:")) {
      nested++; // Such as an alarm, which has its own description.
    } else if (line.startsWith("END:")) {
      nested--;
    } else if (entry && nested <= 1) {
      const match = line.match(
        /^([\w-]+)((?:;[^=]+=(?:"[^"]*"|[^:;]*))*):(.*)$/s,
      );
      if (match && !entry.has(match[1]!)) {
        entry.set(match[1]!, { params: match[2]!, value: match[3]! });
      }
    }
  }
  return entries;
}

/** Reads a date or a time. Times without `Z` are already local. */
function readDate(property: Property | undefined, timezone: string) {
  const match = property?.value.match(
    /^(\d{4})(\d\d)(\d\d)(?:T(\d\d)(\d\d)(\d\d)(Z?))?$/,
  );
  if (!match) return null;
  const [, year, month, day, hour, minute, second, utc] = match;
  const date = `${year}-${month}-${day}`;
  if (!isDate(date)) return null;
  return utc
    ? toLocalDate(new Date(`${date}T${hour}:${minute}:${second}Z`), timezone)
    : date;
}

export function toEvent(entry: Entry, config: Config): Collected | null {
  const get = (name: string) =>
    unescapeText(entry.get(name)?.value ?? "").trim();
  const title = get("SUMMARY").replace(/\s+/g, " ");
  const description = get("DESCRIPTION");
  const uid = get("UID");
  const url = [get("URL"), description, get("LOCATION")]
    .map((text) => text.match(/https?:\/\/[^\s<>"]+/)?.[0])
    .find((link) => link !== undefined && URL.canParse(link));
  if (!title || !uid || !url || get("STATUS") === "CANCELLED") return null;
  if (!mentions(`${title}\n${description}`, config.feeds.keywords)) return null;

  const start = readDate(entry.get("DTSTART"), config.location.timezone);
  let end = readDate(entry.get("DTEND"), config.location.timezone);
  // The end of an all-day event is the day after it.
  if (start && end && entry.get("DTEND")!.value.length === 8 && end > start) {
    end = addDays(end, -1);
  }
  const location = get("LOCATION").replace(/\s+/g, " ");
  const online = /^https?:\/\/|\b(online|virtual)\b/i.test(location);
  return {
    id: `feed-${createHash("sha256").update(uid).digest("hex").slice(0, 10)}`,
    title,
    url,
    source: "feed",
    type: mentions(title, ["CTF", "capture the flag"]) ? "ctf" : "hackathon",
    deadline: null,
    start,
    end: end ?? start,
    mode: online ? "online" : location ? "in-person" : null,
    location: online || !location ? null : location,
    team_size: null,
    audience: null,
    min_age: null,
    eligibility: null,
    fee: null,
    prize: null,
    travel_funded: null,
    topics: [],
    issue: null,
  };
}

export async function collectFeed(
  url: string,
  config: Config,
): Promise<Collected[]> {
  const text = await fetchText(url);
  // An error page would otherwise look like an empty calendar.
  if (!text.includes("BEGIN:VCALENDAR"))
    throw new Error("not an iCal calendar");
  return parseCalendar(text)
    .map((entry) => toEvent(entry, config))
    .filter((event) => event !== null);
}
