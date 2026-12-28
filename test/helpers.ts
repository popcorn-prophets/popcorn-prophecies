import { loadConfig } from "../src/lib/store.ts";
import type { Config, Event } from "../src/lib/schema.ts";

/** The real config with changes, so tests also cover `config.yml` itself. */
export function makeConfig(
  change: (config: Config) => void = () => {},
): Config {
  const config = loadConfig();
  config.unavailable = [];
  config.topics = { prefer: [], avoid: [] };
  change(config);
  return config;
}

export function makeEvent(fields: Partial<Event> = {}): Event {
  return {
    id: "devpost-1",
    title: "Sample Hack",
    url: "https://sample.devpost.com/",
    source: "devpost",
    type: "hackathon",
    deadline: "2027-02-10",
    start: null,
    end: null,
    mode: null,
    location: null,
    team_size: null,
    audience: null,
    min_age: null,
    eligibility: null,
    fee: null,
    prize: null,
    travel_funded: null,
    topics: [],
    issue: null,
    first_seen: "2027-01-01",
    ...fields,
  };
}
