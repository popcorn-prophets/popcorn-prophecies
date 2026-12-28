import { z } from "zod";
import { parseRange } from "../lib/dates.ts";
import { fetchJson } from "../lib/http.ts";
import type { Collected } from "../lib/schema.ts";

const API =
  "https://devpost.com/api/hackathons?status[]=upcoming&status[]=open";
const MAX_PAGES = 50;

const pageSchema = z.object({
  hackathons: z.array(
    z.object({
      id: z.number(),
      title: z.string(),
      url: z.string(),
      displayed_location: z.object({ location: z.string() }),
      submission_period_dates: z.string(),
      themes: z.array(z.object({ name: z.string() })),
      prize_amount: z.string().nullable(),
      invite_only: z.boolean(),
    }),
  ),
  meta: z.object({ total_count: z.number(), per_page: z.number() }),
});
type Hackathon = z.infer<typeof pageSchema>["hackathons"][number];

export function toEvent(item: Hackathon): Collected {
  const range = parseRange(item.submission_period_dates);
  const location = item.displayed_location.location.trim();
  // Hybrid events are written like "Convention Center + Online".
  const venue = location
    .replace(/\b(global|virtual|online|and)\b|\+/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
  const online = /\b(online|virtual)\b/i.test(location);
  const prize = item.prize_amount?.replace(/<[^>]*>/g, "").trim();
  return {
    id: `devpost-${item.id}`,
    title: item.title.trim(),
    url: item.url,
    source: "devpost",
    type: "hackathon",
    // Devpost only lists the submission period, and you can join until it ends.
    deadline: range?.[1] ?? null,
    start: range?.[0] ?? null,
    end: range?.[1] ?? null,
    mode: online ? (venue ? "hybrid" : "online") : venue ? "in-person" : null,
    location: venue ? location : null,
    team_size: null,
    audience: null,
    min_age: null,
    eligibility: null,
    fee: null,
    prize: prize && /[1-9]/.test(prize) ? prize : null,
    travel_funded: null,
    topics: item.themes.map((theme) => theme.name),
    issue: null,
  };
}

export async function collectDevpost(): Promise<Collected[]> {
  const events: Collected[] = [];
  for (let page = 1; page <= MAX_PAGES; page++) {
    const { hackathons, meta } = pageSchema.parse(
      await fetchJson(`${API}&page=${page}`),
    );
    events.push(...hackathons.filter((item) => !item.invite_only).map(toEvent));
    if (page * meta.per_page >= meta.total_count || !hackathons.length) break;
  }
  return events;
}
