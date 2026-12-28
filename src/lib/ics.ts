import { addDays } from "./dates.ts";

export type Entry = {
  uid: string;
  title: string;
  /** The first and last day, both included. */
  start: string;
  end: string;
  url: string;
};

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
  const compact = (date: string) => date.replaceAll("-", "");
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
