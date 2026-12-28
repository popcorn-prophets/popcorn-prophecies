import { expect, test } from "vitest";
import { evaluate, isStale } from "../src/lib/score.ts";
import type { Event } from "../src/lib/schema.ts";
import { makeConfig, makeEvent } from "./helpers.ts";

const TODAY = "2027-01-01";
const run = (
  fields: Partial<Event>,
  change?: Parameters<typeof makeConfig>[0],
) => evaluate(makeEvent(fields), makeConfig(change), TODAY);

test("a local event reaches the alert threshold on its own", () => {
  const { score } = run({ mode: "in-person", location: "Iloilo City" });
  expect(score).toBeGreaterThanOrEqual(makeConfig().scoring.alert_threshold);
});

test("an event with nothing known is kept, not excluded", () => {
  const result = run({ deadline: null });
  expect(result).toMatchObject({ excluded: [], score: 0, place: null });
});

test.each([
  [{ mode: "online" }, "online"],
  [{ location: "Miagao, Iloilo" }, "local"],
  [{ location: "Quezon City" }, "domestic"],
  [{ location: "Berlin" }, "abroad"],
  [{ mode: "hybrid", location: "Berlin" }, "online"],
  [{ location: "Some Hotel", issue: 3 }, null],
] as [Partial<Event>, string | null][])("place of %o", (fields, place) => {
  expect(run(fields).place).toBe(place);
});

test("travel lowers the score, and funding offsets it", () => {
  const unfunded = run({ location: "Berlin" }).score;
  const funded = run({ location: "Berlin", travel_funded: true }).score;
  expect(unfunded).toBeLessThan(0);
  expect(funded).toBeGreaterThan(unfunded);
});

test("travel can be excluded", () => {
  const { excluded } = run({ location: "Manila" }, (config) => {
    config.location.travel = "exclude";
  });
  expect(excluded).toEqual(["Needs travel"]);
});

test("excludes passed deadlines but keeps today's", () => {
  expect(run({ deadline: "2026-12-31" }).excluded).toEqual(["Deadline passed"]);
  expect(run({ deadline: TODAY }).excluded).toEqual([]);
});

test("excludes audiences and ages that rule us out", () => {
  expect(run({ audience: "high_school" }).excluded).toHaveLength(1);
  expect(run({ audience: "college" }).excluded).toEqual([]);
  expect(run({ min_age: 21 }).excluded).toHaveLength(1);
  expect(run({ min_age: 18 }).excluded).toEqual([]);
});

test("exam weeks exclude short events only", () => {
  const exams = (config: ReturnType<typeof makeConfig>) => {
    config.unavailable = [
      { name: "Finals", start: "2027-05-24", end: "2027-05-30" },
    ];
  };
  const base = { deadline: "2027-05-01" };
  expect(
    run({ ...base, start: "2027-05-30", end: "2027-05-31" }, exams).excluded,
  ).toEqual(["Overlaps Finals"]);
  expect(
    run({ ...base, start: "2027-05-31", end: "2027-06-01" }, exams).excluded,
  ).toEqual([]);
  expect(
    run({ ...base, start: "2027-05-01", end: "2027-06-30" }, exams).excluded,
  ).toEqual([]);
});

test("topics match whole words", () => {
  const prefer = (config: ReturnType<typeof makeConfig>) => {
    config.topics.prefer = ["AI"];
  };
  expect(run({ title: "AI Hack" }, prefer).score).toBe(20);
  expect(run({ title: "Taiwan Hack" }, prefer).score).toBe(0);
});

test("old events are dropped unless tracked", () => {
  const old = makeEvent({ deadline: "2026-09-01" });
  expect(isStale(old, TODAY, false)).toBe(true);
  expect(isStale(old, TODAY, true)).toBe(false);
  expect(isStale(makeEvent({ deadline: "2026-12-01" }), TODAY, false)).toBe(
    false,
  );
});
