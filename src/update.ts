import { collectCtftime } from "./collect/ctftime.ts";
import { collectDevpost } from "./collect/devpost.ts";
import { collectFeed } from "./collect/feeds.ts";
import { collectSubmissions } from "./collect/submissions.ts";
import { checkPages, findSeasonReminders } from "./collect/watchlist.ts";
import { addDays, toLocalDate } from "./lib/dates.ts";
import { mergeEvents, removeSubmissions } from "./lib/merge.ts";
import type { Collected } from "./lib/schema.ts";
import { isStale } from "./lib/score.ts";
import {
  loadConfig,
  loadEvents,
  loadState,
  loadTracking,
  loadWatchlist,
  saveEvents,
  saveState,
} from "./lib/store.ts";
import { chooseAlerts } from "./notify/alerts.ts";
import { sendMessage } from "./notify/discord.ts";

const KEEP_SENT_DAYS = 400;

const config = loadConfig();
const tracking = loadTracking();
const watchlist = loadWatchlist();
const saved = loadEvents();
const state = loadState();
const { timezone } = config.location;
const today = toLocalDate(new Date(), timezone);
const warnings: string[] = [];

/** Runs a source. If it fails, its saved events stay and we get a warning. */
async function attempt<T>(
  name: string,
  task: Promise<T>,
  fallback: T,
): Promise<T> {
  try {
    return await task;
  } catch (error) {
    const message = (error as Error).message.split("\n")[0]!;
    warnings.push(`${name}: ${message}`);
    return fallback;
  }
}

const knownIssues = new Set(
  saved.flatMap(({ issue }) => (issue === null ? [] : [issue])),
);
const none: Collected[] = [];
const [devpost, ctftime, feeds, submissions, pages] = await Promise.all([
  config.sources.devpost ? attempt("Devpost", collectDevpost(), none) : none,
  config.sources.ctftime
    ? attempt("CTFtime", collectCtftime(timezone), none)
    : none,
  Promise.all(
    config.feeds.calendars.map((feed) =>
      attempt(feed.name, collectFeed(feed.url, config), none),
    ),
  ).then((lists) => lists.flat()),
  attempt(
    "Submissions",
    collectSubmissions(config, knownIssues, process.env.GITHUB_TOKEN),
    { events: none, withdrawn: [], warnings: [] },
  ),
  checkPages(watchlist, state, today),
]);
warnings.push(...submissions.warnings, ...pages.warnings);

const events = mergeEvents(
  removeSubmissions(saved, submissions.withdrawn),
  [...devpost, ...ctftime, ...feeds, ...submissions.events],
  today,
).filter((event) => !isStale(event, today, event.id in tracking));
saveEvents(events);
console.log(
  `Devpost ${devpost.length}, CTFtime ${ctftime.length}, feeds ${feeds.length}, submissions ${submissions.events.length}, saved ${events.length}`,
);

const alerts = chooseAlerts({
  events,
  tracking,
  config,
  state,
  today,
  changes: pages.changes,
  seasons: findSeasonReminders(watchlist, state, today),
  warnings,
});
const webhookUrl = process.env.DISCORD_WEBHOOK_URL;
if (!webhookUrl) {
  console.log(`DISCORD_WEBHOOK_URL is not set. Would send ${alerts.length}:`);
  for (const { message } of alerts)
    console.log(JSON.stringify(message, null, 2));
} else {
  for (const alert of alerts) {
    try {
      await sendMessage(webhookUrl, alert.message);
      for (const key of alert.keys) state.sent[key] = today;
      alert.onSent?.(state);
    } catch (error) {
      console.error((error as Error).message);
      process.exitCode = 1;
    }
  }
}

const oldest = addDays(today, -KEEP_SENT_DAYS);
state.sent = Object.fromEntries(
  Object.entries(state.sent).filter(([, date]) => date >= oldest),
);
saveState(state);
