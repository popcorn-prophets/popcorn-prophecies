import { toLocalDate } from "./dates.ts";
import { actBy, evaluate } from "./score.ts";
import {
  loadConfig,
  loadEvents,
  loadTracking,
  loadWatchlist,
} from "./store.ts";

/** Everything the site shows, scored as of the build date. */
export function loadView() {
  const config = loadConfig();
  const tracking = loadTracking();
  const today = toLocalDate(new Date(), config.location.timezone);
  const items = loadEvents()
    .map((event) => {
      const result = evaluate(event, config, today);
      const status = tracking[event.id] ?? null;
      const date = actBy(event);
      const followed = status !== null && status !== "skipped";
      const last = event.end ?? event.start ?? date;
      return {
        event,
        result,
        status,
        date,
        /** A strong match, or one we follow. */
        picked:
          followed ||
          (status === null &&
            !result.excluded.length &&
            result.score >= config.scoring.alert_threshold),
        // After we register, a passed deadline no longer matters.
        hidden:
          result.excluded.length > 0 &&
          !(followed && (last === null || last >= today)),
      };
    })
    .sort(
      (a, b) =>
        (a.date ?? "9").localeCompare(b.date ?? "9") ||
        b.result.score - a.result.score,
    );
  // Soonest registration first, and those without a known month last.
  const thisMonth = Number(today.slice(5, 7));
  const yearly = loadWatchlist()
    .map((item) => {
      const waits = item.opens.map((month) => (month - thisMonth + 12) % 12);
      return { ...item, wait: waits.length ? Math.min(...waits) : null };
    })
    .sort((a, b) => (a.wait ?? 99) - (b.wait ?? 99));
  return { config, today, items, yearly };
}
export type ViewItem = ReturnType<typeof loadView>["items"][number];
