import { addDays } from "./dates.ts";
import type { Event } from "./schema.ts";

export type Entry = {
  uid: string;
  title: string;
  /** The first and last day, both included. */
  start: string;
  end: string;
  url: string;
};

const compact = (date: string) => date.replaceAll("-", "");

/** Lists the deadline, and the event itself unless it's just the entry period. */
export function toEntries(event: Event, host: string): Entry[] {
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

/** A link that opens Google Calendar with the entry filled in. */
export function toGoogleUrl({ title, start, end, url }: Entry): string {
  const params = new URLSearchParams({
    action: "TEMPLATE",
    text: title,
    // The end date is exclusive.
    dates: `${compact(start)}/${compact(addDays(end, 1))}`,
    details: url,
  });
  return `https://calendar.google.com/calendar/render?${params}`;
}

const escapeText = (text: string) =>
  text.replace(/[\\;,]/g, "\\$&").replace(/\r?\n/g, "\\n");

/** Splits lines at 75 bytes, as the format requires, without cutting characters. */
function fold(line: string): string {
  const parts: string[] = [];
  let part = "";
  for (const character of line) {
    if (Buffer.byteLength(part + character) > 75) {
      parts.push(part);
      part = " ";
    }
    part += character;
  }
  return [...parts, part].join("\r\n");
}

export function toCalendar(name: string, entries: Entry[], now: Date): string {
  const stamp = now.toISOString().replace(/[-:]|\.\d{3}/g, "");
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    `PRODID:-//${name}//EN`,
    `X-WR-CALNAME:${escapeText(name)}`,
    ...entries.flatMap((entry) => [
      "BEGIN:VEVENT",
      `UID:${entry.uid}`,
      `DTSTAMP:${stamp}`,
      `DTSTART;VALUE=DATE:${compact(entry.start)}`,
      // The end date is exclusive.
      `DTEND;VALUE=DATE:${compact(addDays(entry.end, 1))}`,
      `SUMMARY:${escapeText(entry.title)}`,
      `URL:${entry.url}`,
      "TRANSP:TRANSPARENT",
      "END:VEVENT",
    ]),
    "END:VCALENDAR",
    "",
  ]
    .map(fold)
    .join("\r\n");
}
