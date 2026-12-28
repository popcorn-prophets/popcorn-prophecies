import { load } from "cheerio";
import { toLocalDate } from "./dates.ts";
import type { Collected } from "./schema.ts";

type Json = Record<string, unknown>;

/** Lists every object in a JSON-LD value, including those in `@graph`. */
function flatten(value: unknown): Json[] {
  if (Array.isArray(value)) return value.flatMap(flatten);
  if (typeof value !== "object" || value === null) return [];
  const object = value as Json;
  return [object, ...flatten(object["@graph"])];
}

const text = (value: unknown) =>
  typeof value === "string" && value.trim() ? value.trim() : null;

function readDate(value: unknown, timezone: string): string | null {
  const raw = text(value);
  if (!raw) return null;
  // Without an offset, the time is already local, so the date can be used as is.
  if (!/T.*(Z|[+-]\d{2}:?\d{2})$/.test(raw)) {
    return raw.match(/^\d{4}-\d{2}-\d{2}/)?.[0] ?? null;
  }
  const date = new Date(raw);
  return Number.isNaN(date.getTime()) ? null : toLocalDate(date, timezone);
}

/** Reads event details from a page's JSON-LD, if it has any. */
export function readEventDetails(
  html: string,
  timezone: string,
): Partial<Collected> {
  const $ = load(html);
  const objects = $('script[type="application/ld+json"]')
    .toArray()
    .flatMap((element) => {
      try {
        return flatten(JSON.parse($(element).text()));
      } catch {
        return [];
      }
    });
  const event = objects.find((object) =>
    [object["@type"]]
      .flat()
      .some((type) => /(Event|Hackathon)$/.test(String(type))),
  );
  if (!event) return {};
  const attendance = String(event.eventAttendanceMode ?? "");
  const mode = attendance.includes("Mixed")
    ? "hybrid"
    : attendance.includes("Online")
      ? "online"
      : attendance.includes("Offline")
        ? "in-person"
        : null;
  const place = [event.location]
    .flat()
    .find((item): item is Json => (item as Json | null)?.["@type"] === "Place");
  const address = place?.address as Json | string | undefined;
  const parts =
    typeof address === "object" && address !== null
      ? [address.addressLocality, address.addressCountry]
      : [address];
  const location = [place?.name, ...parts].map(text).filter(Boolean).join(", ");
  return {
    start: readDate(event.startDate, timezone),
    end: readDate(event.endDate, timezone),
    mode,
    location: location || null,
  };
}

/** Readable lines of a page, for noticing new content. */
export function readLines(html: string): string[] {
  const $ = load(html);
  $("script, style, noscript, svg, template, iframe").remove();
  $("br").replaceWith("\n");
  $("p, div, li, h1, h2, h3, h4, h5, h6, tr, td, section, a, option").append(
    "\n",
  );
  const lines = $("body")
    .text()
    .split("\n")
    .map((line) => line.replace(/\s+/g, " ").trim())
    // Short or wordless lines are mostly counters and menu icons.
    .filter((line) => line.length >= 8 && /\p{L}{3}/u.test(line));
  return [...new Set(lines)];
}
