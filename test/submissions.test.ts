import { afterEach, expect, test, vi } from "vitest";
import {
  collectSubmissions,
  isAllowed,
  toEvent,
  type Issue,
} from "../src/collect/submissions.ts";
import { makeConfig } from "./helpers.ts";

const form = (fields: Record<string, string>) =>
  Object.entries(fields)
    .map(([label, value]) => `### ${label}\n\n${value}`)
    .join("\r\n\r\n");

const makeIssue = (
  fields: Record<string, string>,
  rest: Partial<Issue> = {},
): Issue => ({
  number: 7,
  html_url: "https://github.com/o/r/issues/7",
  body: form(fields),
  author_association: "NONE",
  user: { login: "andrianllmm" },
  ...rest,
});

afterEach(() => vi.unstubAllGlobals());

test("reads a full form", () => {
  const { event, warnings } = toEvent(
    makeIssue({
      Title: "Hack Iloilo",
      "Registration deadline": "June 15, 2027",
      Link: "https://example.org/hack",
      Format: "In-person",
      Location: "Iloilo City",
      "Who can join": "College students",
      "Travel funded": "No",
      Topics: "AI, Blue economy",
      Prize: "_No response_",
    }),
  )!;
  expect(warnings).toEqual([]);
  expect(event).toMatchObject({
    id: "issue-7",
    url: "https://example.org/hack",
    deadline: "2027-06-15",
    mode: "in-person",
    audience: "college",
    travel_funded: false,
    topics: ["AI", "Blue economy"],
    prize: null,
  });
});

test("keeps the event but warns about unreadable values", () => {
  const { event, warnings } = toEvent(
    makeIssue({
      Title: "X",
      "Registration deadline": "next week",
      Link: "javascript:alert(1)",
    }),
  )!;
  expect(event).toMatchObject({
    deadline: null,
    url: "https://github.com/o/r/issues/7",
  });
  expect(warnings).toHaveLength(2);
});

test("only accepts issues from the team", () => {
  const stranger = { user: { login: "stranger" } };
  expect(isAllowed(makeIssue({}), ["AndrianLLMM"])).toBe(true);
  expect(isAllowed(makeIssue({}, stranger), ["andrianllmm"])).toBe(false);
  expect(
    isAllowed(makeIssue({}, { ...stranger, author_association: "MEMBER" }), []),
  ).toBe(true);
});

test("collects, withdraws, ignores strangers, and fills blanks from the page", async () => {
  const link = "https://example.org/hack";
  const base = { Title: "Hack", "Registration deadline": "2027-06-15" };
  const issues = [
    makeIssue({ ...base, Link: link, Location: "Iloilo City" }, { number: 1 }),
    makeIssue(base, { number: 2, state_reason: "not_planned" }),
    makeIssue(base, { number: 3, user: { login: "stranger" } }),
  ];
  const page = `<script type="application/ld+json">${JSON.stringify({
    "@graph": [
      {
        "@type": "Event",
        startDate: "2027-07-01T20:00:00Z",
        endDate: "2027-07-03",
        location: { "@type": "Place", name: "Elsewhere" },
      },
    ],
  })}</script>`;
  vi.stubGlobal(
    "fetch",
    async (url: string) =>
      new Response(url === link ? page : JSON.stringify(issues)),
  );
  const result = await collectSubmissions(makeConfig(), new Set(), undefined);
  expect(result.withdrawn).toEqual([2]);
  expect(result.events).toHaveLength(1);
  expect(result.events[0]).toMatchObject({
    issue: 1,
    start: "2027-07-02",
    end: "2027-07-03",
    location: "Iloilo City",
  });
});
