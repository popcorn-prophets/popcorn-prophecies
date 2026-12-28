import { expect, test } from "vitest";
import { chooseAlerts, type Alert } from "../src/notify/alerts.ts";
import type { State } from "../src/lib/schema.ts";
import { makeConfig, makeEvent } from "./helpers.ts";

const FRIDAY = "2027-01-01";
const MONDAY = "2027-01-04";
const local = { location: "Iloilo City", deadline: "2027-02-10" };

const makeState = (): State => ({ sent: {}, last_digest: null, pages: {} });
const choose = (input: Partial<Parameters<typeof chooseAlerts>[0]>) =>
  chooseAlerts({
    events: [],
    tracking: {},
    config: makeConfig(),
    state: makeState(),
    today: FRIDAY,
    changes: [],
    seasons: [],
    warnings: [],
    ...input,
  });
function markSent(state: State, alerts: Alert[], today: string) {
  for (const alert of alerts) {
    for (const key of alert.keys) state.sent[key] = today;
    alert.onSent?.(state);
  }
}
const headings = (alerts: Alert[]) =>
  alerts.map((alert) => alert.message.content);

test("strong matches go out at once, and only once", () => {
  const state = makeState();
  const events = [makeEvent(local)];
  const alerts = choose({ events, state });
  expect(headings(alerts)).toEqual(["**New match**"]);
  markSent(state, alerts, FRIDAY);
  expect(choose({ events, state })).toEqual([]);
});

test("the rest wait for Monday's digest", () => {
  const state = makeState();
  const events = [makeEvent({ mode: "online" })];
  expect(choose({ events, state })).toEqual([]);
  const alerts = choose({ events, state, today: MONDAY });
  expect(headings(alerts)).toEqual(["**Also new this week**"]);
  markSent(state, alerts, MONDAY);
  expect(choose({ events, state, today: "2027-01-11" })).toEqual([]);
});

test("a missed Monday digest goes out on the next run", () => {
  const state = { ...makeState(), last_digest: MONDAY };
  const events = [makeEvent({ mode: "online" })];
  expect(choose({ events, state, today: "2027-01-11" })).toHaveLength(1);
  expect(choose({ events, state, today: "2027-01-12" })).toHaveLength(1);
});

test("a long digest lists 15 events and counts the rest", () => {
  const events = Array.from({ length: 20 }, (_, i) =>
    makeEvent({ id: `devpost-${i}`, mode: "online" }),
  );
  const [alert] = choose({ events, today: MONDAY });
  expect(alert!.message.embeds![0]!.description).toContain("…and 5 more");
  expect(alert!.keys).toHaveLength(20);
});

test("reminds at 7 days and 1 day", () => {
  const state = makeState();
  const events = [makeEvent(local)];
  markSent(state, choose({ events, state }), FRIDAY);
  const sentOn = [];
  for (let day = 1; day <= 10; day++) {
    const today = `2027-02-${String(day).padStart(2, "0")}`;
    const alerts = choose({ events, state, today });
    if (alerts.length) sentOn.push(day);
    markSent(state, alerts, today);
  }
  expect(sentOn).toEqual([3, 9]);
});

test("a missed reminder is sent once, later", () => {
  const state = makeState();
  const events = [makeEvent(local)];
  state.sent["new:devpost-1"] = FRIDAY;
  const alerts = choose({ events, state, today: "2027-02-10" });
  expect(headings(alerts)).toEqual(["**Deadline coming up**"]);
  expect(alerts[0]!.keys).toHaveLength(2);
});

test("a moved deadline gets new reminders", () => {
  const state = makeState();
  state.sent["new:devpost-1"] = FRIDAY;
  const today = "2027-02-09";
  markSent(state, choose({ events: [makeEvent(local)], state, today }), today);
  const moved = [makeEvent({ ...local, deadline: "2027-02-20" })];
  expect(choose({ events: moved, state, today: "2027-02-13" })).toHaveLength(1);
});

test("status decides who gets reminders", () => {
  const today = "2027-02-09";
  const events = [makeEvent({ mode: "online" })];
  const withStatus = (status: string) =>
    choose({ events, today, tracking: { "devpost-1": status } });
  expect(withStatus("interested")).toHaveLength(1);
  expect(withStatus("registered")).toEqual([]);
  expect(withStatus("skipped")).toEqual([]);
});

test("excluded events never alert", () => {
  expect(choose({ events: [makeEvent({ ...local, min_age: 30 })] })).toEqual(
    [],
  );
});

test("event text is escaped, and embeds stay within Discord's limits", () => {
  const events = Array.from({ length: 12 }, (_, i) =>
    makeEvent({
      ...local,
      id: `devpost-${i}`,
      title: "*".repeat(400),
      prize: "_".repeat(900),
      location: "Iloilo " + "|".repeat(900),
    }),
  );
  const alerts = choose({ events });
  expect(alerts).toHaveLength(3);
  for (const { message } of alerts) {
    expect(JSON.stringify(message.embeds).length).toBeLessThan(6000 * 2);
    const visible = message.embeds!.reduce(
      (total, e) => total + e.title.length + e.description!.length,
      0,
    );
    expect(visible).toBeLessThan(6000);
  }
});

test("repeats a failure warning weekly, not daily", () => {
  const state = makeState();
  const warnings = ["CTFtime: ctftime.org returned 500"];
  markSent(state, choose({ warnings, state }), FRIDAY);
  expect(choose({ warnings, state, today: "2027-01-02" })).toEqual([]);
  expect(
    choose({ warnings: ["Other"], state, today: "2027-01-02" }),
  ).toHaveLength(1);
  expect(choose({ warnings, state, today: "2027-01-08" })).toHaveLength(1);
});
