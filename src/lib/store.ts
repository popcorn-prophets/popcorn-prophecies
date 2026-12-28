import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { parse } from "yaml";
import { z } from "zod";
import {
  configSchema,
  eventSchema,
  stateSchema,
  trackingSchema,
  watchlistSchema,
  type Event,
  type State,
} from "./schema.ts";

/** YAML also covers the JSON files. An absent file reads as `fallback`. */
function read<T extends z.ZodType>(
  path: string,
  schema: T,
  fallback?: unknown,
): z.infer<T> {
  const raw =
    fallback !== undefined && !existsSync(path)
      ? fallback
      : (parse(readFileSync(path, "utf8")) ?? fallback);
  const result = schema.safeParse(raw);
  if (!result.success) {
    throw new Error(`${path} is invalid:\n${z.prettifyError(result.error)}`);
  }
  return result.data;
}

const write = (path: string, value: unknown) =>
  writeFileSync(path, JSON.stringify(value, null, 2) + "\n");

export const loadConfig = () => read("config.yml", configSchema);
export const loadWatchlist = () =>
  read("data/watchlist.yml", watchlistSchema, []);
export const loadTracking = () => read("data/tracking.yml", trackingSchema, {});
export const loadEvents = () =>
  read("data/events.json", z.array(eventSchema), []);
export const loadState = () =>
  read("data/state.json", stateSchema, {
    sent: {},
    last_digest: null,
    pages: {},
  });

export const saveEvents = (events: Event[]) =>
  write(
    "data/events.json",
    [...events].sort((a, b) => (a.id < b.id ? -1 : 1)),
  );
export const saveState = (state: State) => write("data/state.json", state);
