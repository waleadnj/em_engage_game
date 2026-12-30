import { expect, it } from "vitest";
import { formatDate, startOfWeek } from "@/lib/week";

it.each([
  ["a Wednesday in winter", "2026-12-30T15:00:00Z", "2026-12-28T05:00:00Z"],
  ["Monday just after local midnight", "2026-12-28T05:00:01Z", "2026-12-28T05:00:00Z"],
  ["late Sunday, already Monday in UTC", "2026-12-28T04:59:59Z", "2026-12-21T05:00:00Z"],
  ["a Wednesday in summer", "2026-07-15T15:00:00Z", "2026-07-13T04:00:00Z"],
  ["the Sunday clocks go forward", "2026-03-08T16:00:00Z", "2026-03-02T05:00:00Z"],
  ["the Sunday clocks go back", "2026-11-01T16:00:00Z", "2026-10-26T04:00:00Z"],
])("starts the week on Monday, local time: %s", (_label, now, expected) => {
  expect(startOfWeek(new Date(now)).toISOString()).toBe(new Date(expected).toISOString());
});

it("shows local dates", () => expect(formatDate(new Date("2026-12-30T03:00:00Z"))).toBe("December 29, 2026"));
