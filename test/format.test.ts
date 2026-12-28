import { expect, test } from "vitest";
import {
  describeDeadline,
  describePlace,
  describeWhen,
} from "../src/lib/format.ts";
import { makeEvent } from "./helpers.ts";

const TODAY = "2027-01-01";

test.each([
  [{ deadline: "2027-01-06" }, "5 days left"],
  [{ deadline: null, start: "2027-01-06" }, "in 5 days"],
  [{ deadline: null, start: "2027-01-02" }, "tomorrow"],
  [{ deadline: "2027-01-01" }, "today"],
  [{ deadline: null }, "unknown"],
])("describeWhen(%o)", (fields, expected) => {
  expect(describeWhen(makeEvent(fields), TODAY)).toBe(expected);
});

test("describes unknown details plainly", () => {
  const event = makeEvent({ deadline: null });
  expect(describeDeadline(event, TODAY)).toBe("Deadline unknown");
  expect(describePlace(event)).toBe("Location unknown");
});
