import type { EventCard } from "./view.ts";

/** An empty value means "any". */
export type Filters = {
  q: string;
  type: string;
  mode: string;
  place: string;
  status: string;
  /** Also show events we can't join. */
  excluded: boolean;
};

export const NO_FILTERS: Filters = {
  q: "",
  type: "",
  mode: "",
  place: "",
  status: "",
  excluded: false,
};

export type Choice = "type" | "mode" | "place" | "status";
export const CHOICES: Choice[] = ["type", "mode", "place", "status"];

export function matches(event: EventCard, filters: Filters): boolean {
  if (event.hidden && !filters.excluded) return false;
  const words = filters.q.toLowerCase().split(/\s+/).filter(Boolean);
  return (
    CHOICES.every((name) => !filters[name] || event[name] === filters[name]) &&
    words.every((word) => event.search.includes(word))
  );
}

export function readFilters(query: string): Filters {
  const params = new URLSearchParams(query);
  const get = (name: string) => params.get(name) ?? "";
  return {
    q: get("q"),
    type: get("type"),
    mode: get("mode"),
    place: get("place"),
    status: get("status"),
    excluded: get("excluded") === "1",
  };
}

export function writeFilters(filters: Filters): URLSearchParams {
  const params = new URLSearchParams();
  for (const [name, value] of Object.entries(filters)) {
    if (value) params.set(name, value === true ? "1" : String(value));
  }
  return params;
}

export const isFiltered = (filters: Filters) => writeFilters(filters).size > 0;
