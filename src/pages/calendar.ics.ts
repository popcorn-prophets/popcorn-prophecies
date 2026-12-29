import type { APIRoute } from "astro";
import { toCalendar } from "../lib/ics.ts";
import { loadView } from "../lib/view.ts";

export const GET: APIRoute = () => {
  const wanted = loadView().items.filter(({ picked }) => picked);
  return new Response(
    toCalendar(
      "Popcorn Prophecies",
      wanted.flatMap(({ entries }) => entries),
      new Date(),
    ),
    { headers: { "Content-Type": "text/calendar; charset=utf-8" } },
  );
};
