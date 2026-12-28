import { expect, test } from "vitest";
import { mergeEvents, removeSubmissions, urlKey } from "../src/lib/merge.ts";
import { makeEvent } from "./helpers.ts";

const TODAY = "2027-01-05";
const submission = {
  id: "issue-7",
  source: "submission",
  issue: 7,
  url: "https://www.sample.devpost.com?utm_source=fb",
};

test("urlKey ignores www, trailing slashes, and tracking parameters", () => {
  expect(urlKey("https://www.a.com/x/?utm_source=fb&id=1#top")).toBe(
    urlKey("http://a.com/x?id=1"),
  );
  expect(urlKey("https://a.com/x?id=1")).not.toBe(
    urlKey("https://a.com/x?id=2"),
  );
});

test("adds new events with today's date", () => {
  const [event] = mergeEvents([], [makeEvent()], TODAY);
  expect(event!.first_seen).toBe(TODAY);
});

test("merging the same events twice changes nothing", () => {
  const input = [makeEvent(), makeEvent({ ...submission, title: "Renamed" })];
  const once = mergeEvents([], input, TODAY);
  expect(once).toHaveLength(1);
  expect(mergeEvents(once, input, "2027-01-06")).toEqual(once);
});

test("a source updates its own event but never blanks a known value", () => {
  const saved = makeEvent({ prize: "$100" });
  const [event] = mergeEvents(
    [saved],
    [makeEvent({ deadline: "2027-03-01", prize: null })],
    TODAY,
  );
  expect(event).toMatchObject({
    deadline: "2027-03-01",
    prize: "$100",
    first_seen: saved.first_seen,
  });
});

test("submitted values win and the original ID stays", () => {
  const fresh = makeEvent({ ...submission, deadline: "2027-02-01" });
  const merged = mergeEvents([makeEvent()], [fresh], TODAY);
  expect(merged).toHaveLength(1);
  expect(merged[0]).toMatchObject({
    id: "devpost-1",
    issue: 7,
    deadline: "2027-02-01",
  });
  const again = mergeEvents(merged, [makeEvent({ prize: "$5" })], TODAY);
  expect(again[0]).toMatchObject({ deadline: "2027-02-01", prize: "$5" });
});

test("matches titles only when dates are close", () => {
  const other = {
    id: "ctftime-2",
    url: "https://other.org/",
    title: "SAMPLE hack!",
  };
  const near = makeEvent({ ...other, deadline: "2027-02-12" });
  const far = makeEvent({ ...other, deadline: "2028-02-10" });
  expect(mergeEvents([makeEvent()], [near], TODAY)).toHaveLength(1);
  expect(mergeEvents([makeEvent()], [far], TODAY)).toHaveLength(2);
});

test("withdrawing a submission keeps events a source lists", () => {
  const own = makeEvent({ ...submission });
  const shared = makeEvent({ issue: 7 });
  expect(removeSubmissions([own, shared], [7])).toEqual([makeEvent()]);
});
