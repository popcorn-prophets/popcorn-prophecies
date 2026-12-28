/** Dates are `YYYY-MM-DD` strings, so they compare correctly as text. */

const DAY = 86_400_000;
const MONTHS = "jan feb mar apr may jun jul aug sep oct nov dec".split(" ");

export function toLocalDate(date: Date, timezone: string): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

export function addDays(date: string, days: number): string {
  return new Date(Date.parse(date) + days * DAY).toISOString().slice(0, 10);
}

export function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(to) - Date.parse(from)) / DAY);
}

export function isDate(text: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) return false;
  const time = Date.parse(text);
  return (
    !Number.isNaN(time) && new Date(time).toISOString().slice(0, 10) === text
  );
}

function build(year: string, month: string, day: string): string | null {
  const index = MONTHS.indexOf(month.slice(0, 3).toLowerCase());
  if (index < 0) return null;
  const date = `${year}-${String(index + 1).padStart(2, "0")}-${day.padStart(2, "0")}`;
  return isDate(date) ? date : null;
}

/** Reads `2026-06-15`, `June 15, 2026`, or `15 June 2026`. */
export function parseDate(text: string): string | null {
  const value = text.trim();
  if (isDate(value)) return value;
  const monthFirst = value.match(/^([a-z]{3,9})\.? (\d{1,2}),? (\d{4})$/i);
  if (monthFirst) return build(monthFirst[3]!, monthFirst[1]!, monthFirst[2]!);
  const dayFirst = value.match(/^(\d{1,2}) ([a-z]{3,9})\.?,? (\d{4})$/i);
  if (dayFirst) return build(dayFirst[3]!, dayFirst[2]!, dayFirst[1]!);
  return null;
}

/** Reads Devpost ranges, such as `Dec 01 - 31, 2026` or `Mar 13, 2027`. */
export function parseRange(text: string): [string, string] | null {
  const match = text
    .trim()
    .match(
      /^([a-z]{3}) (\d{1,2})(?:, (\d{4}))?(?: - (?:([a-z]{3}) )?(\d{1,2}))?(?:, (\d{4}))?$/i,
    );
  if (!match) return null;
  const [, month, day, startYear, endMonth, endDay, endYear] = match;
  const lastYear = endYear ?? startYear;
  if (!lastYear) return null;
  const start = build(startYear ?? lastYear, month!, day!);
  const end = endDay ? build(lastYear, endMonth ?? month!, endDay) : start;
  return start && end ? [start, end] : null;
}

export function formatDate(date: string): string {
  return new Intl.DateTimeFormat("en-US", {
    timeZone: "UTC",
    dateStyle: "medium",
  }).format(new Date(date));
}
