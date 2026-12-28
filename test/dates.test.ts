import { expect, test } from "vitest";
import {
  addDays,
  daysBetween,
  parseDate,
  parseRange,
  toLocalDate,
} from "../src/lib/dates.ts";

test.each([
  ["2026-06-15", "2026-06-15"],
  ["June 15, 2026", "2026-06-15"],
  ["15 Jun 2026", "2026-06-15"],
  ["2026-02-30", null],
  ["Feb 30, 2026", null],
  ["soon", null],
])("parseDate(%s)", (text, expected) => {
  expect(parseDate(text)).toBe(expected);
});

test.each([
  ["Nov 11, 2026 - Jan 11, 2027", ["2026-11-11", "2027-01-11"]],
  ["Dec 01 - 31, 2026", ["2026-12-01", "2026-12-31"]],
  ["Nov 11 - Dec 31, 2026", ["2026-11-11", "2026-12-31"]],
  ["Mar 13, 2027", ["2027-03-13", "2027-03-13"]],
  ["TBA", null],
])("parseRange(%s)", (text, expected) => {
  expect(parseRange(text)).toEqual(expected);
});

test("uses the team's timezone for the current day", () => {
  const lateUtc = new Date("2026-12-28T23:00:00Z");
  expect(toLocalDate(lateUtc, "Asia/Manila")).toBe("2026-12-29");
});

test("date arithmetic crosses years", () => {
  expect(addDays("2026-12-30", 3)).toBe("2027-01-02");
  expect(daysBetween("2026-12-30", "2027-01-02")).toBe(3);
});
