import type { ReactNode } from "react";
import { Badge } from "@/components/ui/badge";
import type { EventCard } from "@/lib/view";

export function EventTags({ event }: { event: EventCard }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {event.status !== "none" && <Badge>{event.status}</Badge>}
      {event.place === "local" && (
        <Badge className="bg-brand-soft text-brand-soft-foreground">
          Nearby
        </Badge>
      )}
      <Badge variant="secondary">{event.typeLabel}</Badge>
      <Badge variant="outline" className="max-w-full">
        <span className="truncate">{event.placeLabel}</span>
      </Badge>
      {event.prize && (
        <Badge variant="outline" className="max-w-full">
          <span className="truncate">{event.prize}</span>
        </Badge>
      )}
      {event.excluded.map((reason) => (
        <Badge key={reason} variant="destructive">
          {reason}
        </Badge>
      ))}
    </div>
  );
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <>
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="min-w-0 wrap-anywhere">{children}</dd>
    </>
  );
}

export function EventDetails({
  event,
  repo,
}: {
  event: EventCard;
  repo: string;
}) {
  const reasons = event.reasons
    .map(({ label, points }) => `${label} ${points > 0 ? "+" : ""}${points}`)
    .join(", ");
  return (
    <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-1.5 text-sm">
      <Row label="Score">{`${event.score}${reasons && ` (${reasons})`}`}</Row>
      <Row label="Who can join">
        {event.audience ?? "Unknown, check the event page"}
      </Row>
      {event.teamSize && <Row label="Team size">{event.teamSize}</Row>}
      {event.fee && <Row label="Fee">{event.fee}</Row>}
      {event.topics.length > 0 && (
        <Row label="Topics">{event.topics.join(", ")}</Row>
      )}
      {event.issue && (
        <Row label="Suggested in">
          <a
            className="underline underline-offset-4"
            href={`${repo}/issues/${event.issue}`}
          >
            #{event.issue}
          </a>
        </Row>
      )}
      <Row label="Set status">
        Add{" "}
        <code className="rounded bg-muted px-1 py-0.5 text-xs">
          {event.id}: interested
        </code>{" "}
        to{" "}
        <a
          className="underline underline-offset-4"
          href={`${repo}/edit/main/data/tracking.yml`}
        >
          tracking.yml
        </a>
      </Row>
    </dl>
  );
}
