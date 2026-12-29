import { expect, test } from "vitest";
import {
  isFiltered,
  matches,
  NO_FILTERS,
  readFilters,
  writeFilters,
} from "../src/lib/filters.ts";
import { evaluate } from "../src/lib/score.ts";
import { toCard } from "../src/lib/view.ts";
import { makeConfig, makeEvent } from "./helpers.ts";

const TODAY = "2027-01-01";
const event = makeEvent({
  title: "Hack Iloilo",
  location: "Miagao",
  topics: ["AI"],
});
const card = toCard(
  {
    event,
    result: evaluate(event, makeConfig(), TODAY),
    status: null,
    date: event.deadline,
    entries: [],
    picked: true,
    hidden: false,
  },
  TODAY,
);

test("matches every word and choice", () => {
  const run = (fields: object) => matches(card, { ...NO_FILTERS, ...fields });
  expect(run({})).toBe(true);
  expect(run({ q: "ai  MIAGAO" })).toBe(true);
  expect(run({ q: "hack manila" })).toBe(false);
  expect(run({ place: "local", type: "hackathon" })).toBe(true);
  expect(run({ place: "local", type: "ctf" })).toBe(false);
  expect(run({ status: "none" })).toBe(true);
});

test("hides events we can't join unless asked", () => {
  const hidden = { ...card, hidden: true };
  expect(matches(hidden, NO_FILTERS)).toBe(false);
  expect(matches(hidden, { ...NO_FILTERS, excluded: true })).toBe(true);
});

test("filters survive a round trip through the URL", () => {
  const filters = { ...NO_FILTERS, q: "a & b", place: "local", excluded: true };
  expect(readFilters(`?${writeFilters(filters)}`)).toEqual(filters);
  expect(isFiltered(filters)).toBe(true);
  expect(isFiltered(readFilters("?view=calendar"))).toBe(false);
});
