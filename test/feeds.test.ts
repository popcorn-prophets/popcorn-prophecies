import { expect, test } from "vitest";
import { parseCalendar, toEvent } from "../src/collect/feeds.ts";
import { toCalendar } from "../src/lib/ics.ts";
import { makeConfig } from "./helpers.ts";

const calendar = (...lines: string[]) =>
  [
    "BEGIN:VCALENDAR",
    "BEGIN:VEVENT",
    "UID:evt-1",
    ...lines,
    "END:VEVENT",
    "END:VCALENDAR",
  ].join("\r\n");
const read = (...lines: string[]) =>
  toEvent(parseCalendar(calendar(...lines))[0]!, makeConfig());

test("reads a Luma event", () => {
  const event = read(
    "DTSTART:20270109T220000Z",
    "DTEND:20270110T100000Z",
    'ORGANIZER;CN="Team: A; B":MAILTO:x@example.org',
    "SUMMARY:Manila AI Hackathon\\, 2027",
    "DESCRIPTION:Get up-to-date information at: https://luma.com/abc\\n\\nAd",
    " dress:\\nMakati",
    "LOCATION:Ayala Triangle\\, Makati City",
    " \\, Philippines",
    "BEGIN:VALARM",
    "DESCRIPTION:Reminder",
    "END:VALARM",
  );
  expect(event).toMatchObject({
    title: "Manila AI Hackathon, 2027",
    url: "https://luma.com/abc",
    start: "2027-01-10",
    end: "2027-01-10",
    mode: "in-person",
    location: "Ayala Triangle, Makati City, Philippines",
  });
});

test("skips events that aren't contests, are cancelled, or have no link", () => {
  const url = "URL:https://example.org/";
  expect(read("SUMMARY:Birthday run", url)).toBeNull();
  expect(read("SUMMARY:Hackathon", url, "STATUS:CANCELLED")).toBeNull();
  expect(read("SUMMARY:Hackathon")).toBeNull();
  expect(read("SUMMARY:Hackathon", url)).not.toBeNull();
});

test("treats a link as the location of an online event", () => {
  const event = read("SUMMARY:Online CTF", "LOCATION:https://luma.com/abc");
  expect(event).toMatchObject({ mode: "online", location: null, type: "ctf" });
});

test("reads back all-day events from our own feed", () => {
  const text = toCalendar(
    "Test",
    [
      {
        uid: "a@b",
        title: `Hackathon, ${"ñ".repeat(80)}`,
        start: "2027-02-01",
        end: "2027-02-03",
        url: "https://example.org/",
      },
    ],
    new Date(),
  );
  expect(toEvent(parseCalendar(text)[0]!, makeConfig())).toMatchObject({
    title: `Hackathon, ${"ñ".repeat(80)}`,
    start: "2027-02-01",
    end: "2027-02-03",
  });
});
