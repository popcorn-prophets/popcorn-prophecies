import type { APIRoute, GetStaticPaths } from "astro";
import { toCalendar, type Entry } from "../../lib/ics.ts";
import { loadView } from "../../lib/view.ts";

/** One file per event, for adding just that event to a calendar. */
export const getStaticPaths: GetStaticPaths = () =>
  loadView()
    .items.filter(({ entries }) => entries.length)
    .map(({ event, entries }) => ({
      params: { id: event.id },
      props: { title: event.title, entries },
    }));

export const GET: APIRoute<{ title: string; entries: Entry[] }> = ({ props }) =>
  new Response(toCalendar(props.title, props.entries, new Date()), {
    headers: { "Content-Type": "text/calendar; charset=utf-8" },
  });
