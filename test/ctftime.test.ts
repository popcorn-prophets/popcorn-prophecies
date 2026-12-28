import { expect, test } from "vitest";
import { toEvent } from "../src/collect/ctftime.ts";

const item = {
  id: 3492,
  title: "GaianSpace Perihelion CTF 2027",
  url: "https://gaian.space/ctf",
  ctftime_url: "https://ctftime.org/event/3492/",
  start: "2027-01-02T18:00:00+00:00",
  finish: "2027-01-03T18:00:00+00:00",
  onsite: false,
  location: "",
  restrictions: "Open",
  prizes: "The top three teams…",
  format: "Jeopardy",
};

test("uses the team's timezone for dates", () => {
  expect(toEvent(item, "Asia/Manila")).toMatchObject({
    start: "2027-01-03",
    end: "2027-01-04",
    mode: "online",
    audience: "anyone",
    location: null,
  });
});

test("keeps restrictions it can't classify as text", () => {
  const event = toEvent({ ...item, restrictions: "Casual", url: "" }, "UTC");
  expect(event).toMatchObject({
    audience: null,
    eligibility: "Casual",
    url: item.ctftime_url,
  });
});
