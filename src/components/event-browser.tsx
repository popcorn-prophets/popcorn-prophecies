import { useEffect, useState, type ReactNode } from "react";
import { CalendarIcon, ListIcon, SearchXIcon, TicketIcon } from "lucide-react";
import { EventCalendar } from "@/components/event-calendar";
import { EventFilters } from "@/components/event-filters";
import { EventRow, EventTicket } from "@/components/event-list";
import { Button } from "@/components/ui/button";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  isFiltered,
  matches,
  NO_FILTERS,
  readFilters,
  writeFilters,
  type Filters,
} from "@/lib/filters";
import type { EventCard } from "@/lib/view";

type Props = {
  events: EventCard[];
  statuses: string[];
  today: string;
  repo: string;
  suggestUrl: string;
  /** The yearly events, shown between the top picks and the rest. */
  children?: ReactNode;
};

export function EventBrowser(props: Props) {
  const { events, statuses, today, repo, suggestUrl, children } = props;
  const [filters, setFilters] = useState(NO_FILTERS);
  const [view, setView] = useState("list");
  const [ready, setReady] = useState(false);

  // The page is built without knowing the URL's query, so read it afterwards.
  useEffect(() => {
    setFilters(readFilters(location.search));
    if (new URLSearchParams(location.search).get("view") === "calendar") {
      setView("calendar");
    }
    setReady(true);
  }, []);
  useEffect(() => {
    if (!ready) return;
    const params = writeFilters(filters);
    if (view === "calendar") params.set("view", view);
    history.replaceState(
      null,
      "",
      params.size ? `?${params}` : location.pathname,
    );
  }, [filters, view, ready]);

  const change = (next: Partial<Filters>) =>
    setFilters((current) => ({ ...current, ...next }));
  const shown = events.filter((event) => matches(event, filters));
  const picks = shown.filter((event) => event.picked);
  const rest = shown.filter((event) => !event.picked);
  const filtered = isFiltered(filters);

  return (
    <Tabs value={view} onValueChange={setView} className="gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <EventFilters filters={filters} statuses={statuses} onChange={change} />
        <TabsList aria-label="View" className="h-9!">
          <TabsTrigger value="list" className="px-2.5">
            <ListIcon /> List
          </TabsTrigger>
          <TabsTrigger value="calendar" className="px-2.5">
            <CalendarIcon /> Calendar
          </TabsTrigger>
        </TabsList>
      </div>
      <div className="flex h-7 items-center gap-2 text-sm text-muted-foreground">
        <p role="status">
          {shown.length} {shown.length === 1 ? "event" : "events"}
        </p>
        {filtered && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setFilters(NO_FILTERS)}
          >
            Clear filters
          </Button>
        )}
      </div>

      <TabsContent value="list" className="space-y-10">
        {(picks.length > 0 || !filtered) && (
          <section aria-labelledby="picks">
            <h2 id="picks" className="mb-3 text-lg font-semibold">
              Top picks
            </h2>
            {picks.length > 0 ? (
              <div
                role="list"
                className="grid items-start gap-4 md:grid-cols-2 lg:grid-cols-3"
              >
                {picks.map((event) => (
                  <EventTicket key={event.id} event={event} repo={repo} />
                ))}
              </div>
            ) : (
              <Empty className="border">
                <EmptyHeader>
                  <EmptyMedia variant="icon">
                    <TicketIcon />
                  </EmptyMedia>
                  <EmptyTitle>No strong matches right now</EmptyTitle>
                  <EmptyDescription>
                    Heard of a contest we should join? Add it and it'll show up
                    here.
                  </EmptyDescription>
                </EmptyHeader>
                <EmptyContent>
                  <Button asChild variant="outline">
                    <a href={suggestUrl}>Suggest an event</a>
                  </Button>
                </EmptyContent>
              </Empty>
            )}
          </section>
        )}
        {!filtered && <div>{children}</div>}
        {rest.length > 0 && (
          <section aria-labelledby="rest">
            <h2 id="rest" className="mb-3 text-lg font-semibold">
              More events
            </h2>
            <ul className="divide-y rounded-xl border">
              {rest.map((event) => (
                <EventRow key={event.id} event={event} repo={repo} />
              ))}
            </ul>
          </section>
        )}
        {filtered && !shown.length && (
          <Empty className="border">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <SearchXIcon />
              </EmptyMedia>
              <EmptyTitle>No events match these filters</EmptyTitle>
            </EmptyHeader>
          </Empty>
        )}
      </TabsContent>
      <TabsContent value="calendar">
        <EventCalendar events={shown} today={today} />
      </TabsContent>
    </Tabs>
  );
}
