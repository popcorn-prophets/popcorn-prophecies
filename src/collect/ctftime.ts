import { z } from "zod";
import { toLocalDate } from "../lib/dates.ts";
import { fetchJson } from "../lib/http.ts";
import type { Collected } from "../lib/schema.ts";

const DAYS_AHEAD = 90;

const itemSchema = z.object({
  id: z.number(),
  title: z.string(),
  url: z.string(),
  ctftime_url: z.string(),
  start: z.string(),
  finish: z.string(),
  onsite: z.boolean(),
  location: z.string(),
  restrictions: z.string(),
  prizes: z.string(),
  format: z.string(),
});
type Item = z.infer<typeof itemSchema>;

const AUDIENCES: Record<string, Collected["audience"]> = {
  Open: "anyone",
  Academic: "college",
  "High-school": "high_school",
};

export function toEvent(item: Item, timezone: string): Collected {
  const location = item.location.trim();
  return {
    id: `ctftime-${item.id}`,
    title: item.title.trim(),
    url: /^https?:\/\//.test(item.url) ? item.url : item.ctftime_url,
    source: "ctftime",
    type: "ctf",
    // CTFtime has no registration deadline, so the start date is used instead.
    deadline: null,
    start: toLocalDate(new Date(item.start), timezone),
    end: toLocalDate(new Date(item.finish), timezone),
    mode: item.onsite ? "in-person" : "online",
    location: location || null,
    team_size: null,
    audience: AUDIENCES[item.restrictions] ?? null,
    min_age: null,
    eligibility: AUDIENCES[item.restrictions]
      ? null
      : item.restrictions || null,
    fee: null,
    // The field is free text that can run for pages.
    prize: item.prizes.trim() ? "See event page" : null,
    travel_funded: null,
    topics: ["Cybersecurity", item.format].filter(Boolean),
    issue: null,
  };
}

export async function collectCtftime(timezone: string): Promise<Collected[]> {
  const start = Math.floor(Date.now() / 1000);
  const finish = start + DAYS_AHEAD * 86_400;
  const items = z
    .array(itemSchema)
    .parse(
      await fetchJson(
        `https://ctftime.org/api/v1/events/?limit=100&start=${start}&finish=${finish}`,
      ),
    );
  return items
    .filter((item) => item.restrictions !== "Prequalified")
    .map((item) => toEvent(item, timezone));
}
