import { z } from "zod";
import { isDate } from "./dates.ts";

const date = z.string().refine(isDate, "Use a real date as YYYY-MM-DD");
const httpUrl = z.url({ protocol: /^https?$/ });

export const AUDIENCES = [
  "anyone",
  "college",
  "high_school",
  "professionals",
] as const;
export const TYPES = ["hackathon", "ctf", "contest"] as const;
export const MODES = ["online", "in-person", "hybrid"] as const;

/** `null` always means unknown. */
export const eventSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  url: httpUrl,
  source: z.string(),
  type: z.enum(TYPES),
  deadline: date.nullable(),
  start: date.nullable(),
  end: date.nullable(),
  mode: z.enum(MODES).nullable(),
  location: z.string().nullable(),
  team_size: z.string().nullable(),
  audience: z.enum(AUDIENCES).nullable(),
  min_age: z.number().nullable(),
  eligibility: z.string().nullable(),
  fee: z.string().nullable(),
  prize: z.string().nullable(),
  travel_funded: z.boolean().nullable(),
  topics: z.array(z.string()),
  /** Issue number, if a teammate submitted it. */
  issue: z.number().nullable(),
  first_seen: date,
});
export type Event = z.infer<typeof eventSchema>;
export type Collected = Omit<Event, "first_seen">;

export const configSchema = z.strictObject({
  team: z.strictObject({
    members: z.array(z.string()),
    audiences: z.array(z.enum(AUDIENCES)).min(1),
    min_age: z.number(),
  }),
  sources: z.strictObject({ ctftime: z.boolean(), devpost: z.boolean() }),
  feeds: z.strictObject({
    keywords: z.array(z.string()),
    calendars: z.array(z.strictObject({ name: z.string(), url: httpUrl })),
  }),
  location: z.strictObject({
    timezone: z.string(),
    local: z.array(z.string()),
    domestic: z.array(z.string()),
    travel: z.enum(["allow", "exclude"]),
  }),
  unavailable: z.array(
    z
      .strictObject({ name: z.string(), start: date, end: date })
      .refine((week) => week.start <= week.end, "start must not be after end"),
  ),
  topics: z.strictObject({
    prefer: z.array(z.string()),
    avoid: z.array(z.string()),
  }),
  scoring: z.strictObject({
    local: z.number(),
    online: z.number(),
    domestic: z.number(),
    abroad: z.number(),
    travel_funded: z.number(),
    preferred_topic: z.number(),
    avoided_topic: z.number(),
    prize: z.number(),
    submitted: z.number(),
    alert_threshold: z.number(),
  }),
  reminder_days: z.array(z.number().int().nonnegative()),
  site: z.strictObject({
    url: httpUrl,
    repo: z.string().regex(/^[^/]+\/[^/]+$/),
  }),
});
export type Config = z.infer<typeof configSchema>;

export const watchlistSchema = z.array(
  z.strictObject({
    name: z.string(),
    url: httpUrl.optional(),
    /** Set to false for pages that need a login, such as Facebook. */
    watch: z.boolean().default(true),
    /** Months (1 to 12) when registration usually opens. */
    opens: z.array(z.number().int().min(1).max(12)).default([]),
    note: z.string().optional(),
  }),
);
export type WatchItem = z.infer<typeof watchlistSchema>[number];

/** Event ID to `interested`, `registered`, `submitted`, `skipped`, or a result. */
export const trackingSchema = z.record(z.string(), z.string());
export type Tracking = z.infer<typeof trackingSchema>;

export const stateSchema = z.object({
  /** Alert key to the date it was sent. */
  sent: z.record(z.string(), date),
  last_digest: date.nullable(),
  /** Hashes of the lines seen on each watched page. */
  pages: z.record(
    z.string(),
    z.object({ lines: z.array(z.string()), changed: date }),
  ),
});
export type State = z.infer<typeof stateSchema>;
export type PageSnapshot = State["pages"][string];
