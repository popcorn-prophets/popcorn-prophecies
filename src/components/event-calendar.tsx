import { useState } from "react";
import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTitle,
  PopoverTrigger,
} from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import type { EventCard } from "@/lib/view";

const DAY_LIMIT = 3;

const format = (date: string, options: Intl.DateTimeFormatOptions) =>
  new Date(date).toLocaleDateString("en-US", { ...options, timeZone: "UTC" });

function EventLink({ event, wrap }: { event: EventCard; wrap?: boolean }) {
  return (
    <a
      href={event.url}
      title={event.title}
      className={cn(
        "block rounded-md bg-muted px-2 py-1 text-xs font-medium outline-none hover:bg-border focus-visible:ring-3 focus-visible:ring-ring/50 max-md:py-2 max-md:text-sm",
        !wrap && "md:truncate",
        event.picked &&
          "bg-brand-soft text-brand-soft-foreground hover:bg-brand-soft/70",
      )}
    >
      {event.title}
    </a>
  );
}

export function EventCalendar({
  events,
  today,
}: {
  events: EventCard[];
  today: string;
}) {
  const [month, setMonth] = useState(today.slice(0, 7));
  const [year, index] = month.split("-").map(Number) as [number, number];
  const shift = (by: number) =>
    setMonth(
      new Date(Date.UTC(year, index - 1 + by)).toISOString().slice(0, 7),
    );

  const dates = Array.from(
    { length: new Date(Date.UTC(year, index, 0)).getUTCDate() },
    (_, day) => `${month}-${String(day + 1).padStart(2, "0")}`,
  );
  const onDate = (date: string) =>
    events
      .filter((event) => event.date === date)
      .sort((a, b) => Number(b.picked) - Number(a.picked));
  const isEmpty = !events.some((event) => event.date?.startsWith(month));

  return (
    <section aria-labelledby="month">
      <div className="mb-4 flex items-center gap-2">
        <div className="flex-1">
          <h2 id="month" aria-live="polite" className="text-lg font-semibold">
            {format(`${month}-01`, { month: "long", year: "numeric" })}
          </h2>
          <p className="text-sm text-muted-foreground">
            Shown on the deadline, or the start date if there is none
          </p>
        </div>
        <Button
          variant="outline"
          size="lg"
          onClick={() => setMonth(today.slice(0, 7))}
        >
          Today
        </Button>
        <Button
          variant="outline"
          size="icon-lg"
          aria-label="Previous month"
          onClick={() => shift(-1)}
        >
          <ChevronLeftIcon />
        </Button>
        <Button
          variant="outline"
          size="icon-lg"
          aria-label="Next month"
          onClick={() => shift(1)}
        >
          <ChevronRightIcon />
        </Button>
      </div>

      {/* A month grid is too narrow on phones, so they list only days with events. */}
      <ol className="overflow-hidden rounded-xl border max-md:divide-y md:grid md:grid-cols-7 md:gap-px md:bg-border">
        {Array.from(
          { length: new Date(`${month}-01`).getUTCDay() },
          (_, day) => (
            <li
              key={day}
              aria-hidden="true"
              className="bg-muted/60 max-md:hidden"
            />
          ),
        )}
        {dates.map((date) => {
          const found = onDate(date);
          // A button that hides a single event would take the same space.
          const shown = found.length > DAY_LIMIT + 1 ? DAY_LIMIT : found.length;
          return (
            <li
              key={date}
              className={cn(
                "min-w-0 space-y-1 bg-background p-2 md:min-h-28",
                !found.length && "max-md:hidden",
              )}
            >
              <time
                dateTime={date}
                aria-current={date === today ? "date" : undefined}
                className={cn(
                  "inline-block rounded-md text-xs text-muted-foreground tabular-nums",
                  date === today &&
                    "bg-primary px-1.5 py-0.5 font-medium text-primary-foreground",
                )}
              >
                {format(date, { weekday: "short" })} {Number(date.slice(8))}
              </time>
              {found.slice(0, shown).map((event) => (
                <EventLink key={event.id} event={event} />
              ))}
              {shown < found.length && (
                <Popover>
                  <PopoverTrigger asChild>
                    <Button
                      variant="ghost"
                      size="xs"
                      className="w-full justify-start"
                    >
                      +{found.length - shown} more
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent
                    aria-label={`Events on ${format(date, { month: "long", day: "numeric" })}`}
                  >
                    <PopoverTitle>
                      {format(date, { month: "long", day: "numeric" })}
                    </PopoverTitle>
                    {found.map((event) => (
                      <EventLink key={event.id} event={event} wrap />
                    ))}
                  </PopoverContent>
                </Popover>
              )}
            </li>
          );
        })}
        {/* Fills the last week. */}
        {Array.from(
          {
            length: 6 - new Date(dates[dates.length - 1]!).getUTCDay(),
          },
          (_, day) => (
            <li
              key={`end-${day}`}
              aria-hidden="true"
              className="bg-muted/60 max-md:hidden"
            />
          ),
        )}
        {isEmpty && (
          <li className="p-6 text-center text-sm text-muted-foreground md:hidden">
            No events this month.
          </li>
        )}
      </ol>
    </section>
  );
}
