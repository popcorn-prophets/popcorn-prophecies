import { toLocalDate } from "./dates.ts";
import { actBy, evaluate } from "./score.ts";
import { loadConfig, loadEvents, loadTracking } from "./store.ts";

/** Everything the site shows, scored as of the build date. */
export function loadView() {
  const config = loadConfig();
  const tracking = loadTracking();
  const today = toLocalDate(new Date(), config.location.timezone);
  const items = loadEvents()
    .map((event) => ({
      event,
      result: evaluate(event, config, today),
      status: tracking[event.id] ?? null,
      date: actBy(event),
    }))
    .sort(
      (a, b) =>
        b.result.score - a.result.score ||
        (a.date ?? "9").localeCompare(b.date ?? "9"),
    );
  return { config, today, items };
}
export type ViewItem = ReturnType<typeof loadView>["items"][number];
