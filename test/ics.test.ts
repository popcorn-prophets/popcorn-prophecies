import { expect, test } from "vitest";
import { toCalendar } from "../src/lib/ics.ts";

test("writes a valid all-day event", () => {
  const calendar = toCalendar(
    "Test",
    [
      {
        uid: "issue-1@example.org",
        title: `Hack, Iloilo; ${"ñ".repeat(80)}`,
        start: "2027-12-30",
        end: "2027-12-31",
        url: "https://example.org/",
      },
    ],
    new Date("2027-01-01T00:00:00.000Z"),
  );
  expect(calendar).toContain("DTSTAMP:20270101T000000Z\r\n");
  expect(calendar).toContain("DTSTART;VALUE=DATE:20271230\r\n");
  expect(calendar).toContain("DTEND;VALUE=DATE:20280101\r\n");
  expect(calendar).toContain("SUMMARY:Hack\\, Iloilo\\; ñ");
  const lines = calendar.split("\r\n");
  expect(Math.max(...lines.map((line) => Buffer.byteLength(line)))).toBe(75);
  expect(lines.join("\n").replaceAll("\n ", "")).toContain("ñ".repeat(80));
});
