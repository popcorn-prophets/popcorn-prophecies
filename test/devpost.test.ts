import { expect, test } from "vitest";
import { toEvent } from "../src/collect/devpost.ts";

const item = {
  id: 32026,
  title: "Open Agentic Web Challenge",
  url: "https://cognizant-agenticweb.devpost.com/",
  displayed_location: { location: "Online" },
  submission_period_dates: "Nov 11, 2026 - Jan 11, 2027",
  themes: [{ name: "Web" }],
  prize_amount: "$<span data-currency-value>10,000</span>",
  invite_only: false,
};

test("reads an online hackathon", () => {
  expect(toEvent(item)).toMatchObject({
    id: "devpost-32026",
    deadline: "2027-01-11",
    start: "2026-11-11",
    mode: "online",
    location: null,
    prize: "$10,000",
    topics: ["Web"],
  });
});

test("reads a venue and treats a zero prize as unknown", () => {
  const event = toEvent({
    ...item,
    displayed_location: { location: "University of Portland" },
    prize_amount: "$<span data-currency-value>0</span>",
  });
  expect(event).toMatchObject({
    mode: "in-person",
    location: "University of Portland",
    prize: null,
  });
});

test.each([
  ["Convention Center + Online", "hybrid", "Convention Center + Online"],
  ["Global Online virtual online", "online", null],
  ["", null, null],
])("reads the mode of %j", (location, mode, expected) => {
  const event = toEvent({ ...item, displayed_location: { location } });
  expect(event).toMatchObject({ mode, location: expected });
});
