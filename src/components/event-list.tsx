import { ChevronDownIcon } from "lucide-react";
import { EventDetails, EventTags } from "@/components/event-details";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { cn } from "@/lib/utils";
import type { EventCard } from "@/lib/view";

type Props = { event: EventCard; repo: string };

function DateTile({ event }: { event: EventCard }) {
  const { date, soon } = event;
  return (
    <div
      className={cn(
        "flex size-12 shrink-0 flex-col items-center justify-center rounded-lg bg-muted leading-none tabular-nums",
        event.picked && "bg-brand-soft text-brand-soft-foreground",
        soon && "bg-destructive/10 text-destructive",
      )}
    >
      {date ? (
        <time dateTime={date} className="contents">
          <span className="text-xs leading-none font-medium">
            {new Date(date).toLocaleDateString("en-US", {
              month: "short",
              timeZone: "UTC",
            })}
          </span>{" "}
          <span className="mt-1 text-lg leading-none font-semibold">
            {Number(date.slice(8))}
          </span>
        </time>
      ) : (
        <span className="text-xs font-medium">TBA</span>
      )}
    </div>
  );
}

function When({ event }: { event: EventCard }) {
  if (!event.date) return <>Deadline unknown</>;
  return (
    <>
      {event.dateLabel}{" "}
      <span
        className={cn(
          "font-medium text-foreground",
          event.soon && "text-destructive",
        )}
      >
        {event.when}
      </span>
    </>
  );
}

function DetailsButton({ event }: { event: EventCard }) {
  return (
    <CollapsibleTrigger asChild>
      <Button
        variant="ghost"
        size="icon-lg"
        aria-label={`Details of ${event.title}`}
        className="[&[data-state=open]>svg]:rotate-180"
      >
        <ChevronDownIcon className="transition-transform" />
      </Button>
    </CollapsibleTrigger>
  );
}

const titleLink =
  "rounded-sm underline-offset-4 outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50";

/** A strong match, or an event we follow. */
export function EventTicket({ event, repo }: Props) {
  return (
    <Collapsible asChild>
      <Card role="listitem">
        <CardHeader>
          <div className="flex gap-3">
            <DateTile event={event} />
            <div className="min-w-0 space-y-1">
              <CardTitle className="text-base font-semibold text-balance wrap-anywhere">
                <h3>
                  <a className={titleLink} href={event.url}>
                    {event.title}
                  </a>
                </h3>
              </CardTitle>
              <CardDescription>
                <When event={event} />
              </CardDescription>
            </div>
          </div>
          <CardAction>
            <DetailsButton event={event} />
          </CardAction>
        </CardHeader>
        <CardContent>
          <EventTags event={event} />
          <CollapsibleContent className="mt-4 border-t pt-4">
            <EventDetails event={event} repo={repo} />
          </CollapsibleContent>
        </CardContent>
      </Card>
    </Collapsible>
  );
}

export function EventRow({ event, repo }: Props) {
  return (
    <Collapsible asChild>
      <li className="px-3 py-3 sm:px-4">
        <div className="flex items-start gap-3 sm:gap-4">
          <DateTile event={event} />
          <div className="min-w-0 flex-1 space-y-1.5">
            <div className="flex flex-col justify-between gap-x-4 sm:flex-row">
              <h3 className="text-sm font-medium wrap-anywhere">
                <a className={titleLink} href={event.url}>
                  {event.title}
                </a>
              </h3>
              <p className="shrink-0 text-sm text-muted-foreground">
                <When event={event} />
              </p>
            </div>
            <EventTags event={event} />
          </div>
          <DetailsButton event={event} />
        </div>
        <CollapsibleContent className="mt-3 sm:pl-16">
          <EventDetails event={event} repo={repo} />
        </CollapsibleContent>
      </li>
    </Collapsible>
  );
}
