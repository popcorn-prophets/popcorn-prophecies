import { daysBetween, formatDate } from "./dates.ts";
import type { Event } from "./schema.ts";
import { actBy } from "./score.ts";

export function describeDaysLeft(date: string, today: string): string {
  const days = daysBetween(today, date);
  if (days < 0) return "passed";
  if (days === 0) return "today";
  return days === 1 ? "tomorrow" : `${days} days left`;
}

/** Finishes "Deadline …", "Starts …", or "Ends …", such as `Starts in 5 days`. */
export function describeWhen(event: Event, today: string): string {
  const date = actBy(event);
  if (!date) return "unknown";
  const text = describeDaysLeft(date, today);
  return event.deadline ? text : text.replace(/^(\d+ days) left$/, "in $1");
}

/** The date that matters most, such as `Deadline Jan 11, 2027 (13 days left)`. */
export function describeDeadline(event: Event, today: string): string {
  const date = actBy(event);
  if (!date) return "Deadline unknown";
  const label = event.deadline ? "Deadline" : event.start ? "Starts" : "Ends";
  return `${label} ${formatDate(date)} (${describeWhen(event, today)})`;
}

export function describePlace(event: Event): string {
  const mode = event.mode && event.mode[0]!.toUpperCase() + event.mode.slice(1);
  return (
    [mode, event.location].filter(Boolean).join(", ") || "Location unknown"
  );
}
