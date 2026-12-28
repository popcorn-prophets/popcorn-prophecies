import type { PageChange, SeasonReminder } from "../collect/watchlist.ts";
import { daysBetween } from "../lib/dates.ts";
import { describeDeadline, describePlace } from "../lib/format.ts";
import type { Config, Event, State, Tracking } from "../lib/schema.ts";
import { actBy, evaluate, type Evaluation } from "../lib/score.ts";
import { escapeText, truncate, type Embed, type Message } from "./discord.ts";

export type Alert = {
  message: Message;
  /** Recorded once the message is sent, so it isn't sent again. */
  keys: string[];
  onSent?: (state: State) => void;
};

type Input = {
  events: Event[];
  tracking: Tracking;
  config: Config;
  state: State;
  today: string;
  changes: PageChange[];
  seasons: SeasonReminder[];
  warnings: string[];
};
type Scored = { event: Event; result: Evaluation };

const COLOR = 0xe8880a;
/** Keeps a message under Discord's limit of 6,000 characters in all embeds. */
const EMBEDS_PER_MESSAGE = 5;
const DIGEST_SIZE = 15;
const DIGEST_DAYS = 7;
const WARNING_DAYS = 7;
const MONDAY = 1;

function toEmbed({ event, result }: Scored, today: string): Embed {
  const why = result.reasons
    .map(({ label, points }) => `${label} ${points > 0 ? "+" : ""}${points}`)
    .join(", ");
  const facts = [
    describeDeadline(event, today),
    describePlace(event),
    event.prize && `Prize: ${event.prize}`,
    event.team_size && `Team size: ${event.team_size}`,
    event.fee && `Fee: ${event.fee}`,
    `Who can join: ${event.audience?.replace("_", " ") ?? event.eligibility ?? "unknown"}`,
    `Score ${result.score}: ${why}`,
  ];
  return {
    title: escapeText(truncate(event.title, 200)),
    url: event.url,
    color: COLOR,
    description: facts
      .filter((fact) => fact !== null)
      .map((fact) => escapeText(truncate(fact, 150)))
      .join("\n"),
  };
}

function chunk<T>(items: T[], size: number): T[][] {
  const chunks: T[][] = [];
  for (let i = 0; i < items.length; i += size)
    chunks.push(items.slice(i, i + size));
  return chunks;
}

export function chooseAlerts(input: Input): Alert[] {
  const { events, tracking, config, state, today } = input;
  const threshold = config.scoring.alert_threshold;
  const isSent = (key: string) => key in state.sent;
  const alerts: Alert[] = [];

  const open: Scored[] = events
    .map((event) => ({ event, result: evaluate(event, config, today) }))
    .filter(({ result }) => !result.excluded.length)
    .sort(
      (a, b) =>
        b.result.score - a.result.score ||
        (actBy(a.event) ?? "9").localeCompare(actBy(b.event) ?? "9"),
    );

  const dueReminders = (event: Event) => {
    const last = actBy(event);
    if (!last) return [];
    const left = daysBetween(today, last);
    return config.reminder_days
      .filter((days) => left <= days)
      .map((days) => `remind:${event.id}:${last}:${days}`);
  };

  // New events. The deadline is in the message, so due reminders are covered.
  const fresh = open.filter(
    ({ event }) => !isSent(`new:${event.id}`) && !tracking[event.id],
  );
  const strong = fresh.filter(({ result }) => result.score >= threshold);
  for (const group of chunk(strong, EMBEDS_PER_MESSAGE)) {
    alerts.push({
      message: {
        content: group.length === 1 ? "**New match**" : "**New matches**",
        embeds: group.map((item) => toEmbed(item, today)),
      },
      keys: group.flatMap(({ event }) => [
        `new:${event.id}`,
        ...dueReminders(event),
      ]),
    });
  }

  // Deadlines. After a missed run, all due reminders become one message.
  const reminders = open.filter(({ event, result }) => {
    if (strong.some((item) => item.event === event)) return false;
    const status = tracking[event.id];
    const wanted = status ? status === "interested" : result.score >= threshold;
    return wanted && dueReminders(event).some((key) => !isSent(key));
  });
  for (const group of chunk(reminders, EMBEDS_PER_MESSAGE)) {
    alerts.push({
      message: {
        content: "**Deadline coming up**",
        embeds: group.map((item) => toEmbed(item, today)),
      },
      keys: group.flatMap(({ event }) => dueReminders(event)),
    });
  }

  for (const { item, month, key } of input.seasons) {
    const name = new Date(`${month}-01`).toLocaleString("en-US", {
      month: "long",
      timeZone: "UTC",
    });
    alerts.push({
      message: {
        content: "**Time to check a yearly event**",
        embeds: [
          {
            title: escapeText(item.name),
            url: item.url,
            color: COLOR,
            description: [`Registration usually opens in ${name}.`, item.note]
              .filter((line) => line !== undefined)
              .map(escapeText)
              .join("\n"),
          },
        ],
      },
      keys: [key],
    });
  }

  for (const { item, newLines, snapshot } of input.changes) {
    const shown = newLines
      .slice(0, 5)
      .map((line) => `- ${escapeText(truncate(line, 200))}`);
    if (newLines.length > 5) shown.push(`…and ${newLines.length - 5} more`);
    alerts.push({
      message: {
        content: "**A watched page changed**",
        embeds: [
          {
            title: escapeText(item.name),
            url: item.url,
            color: COLOR,
            description: shown.join("\n"),
          },
        ],
      },
      keys: [],
      onSent: (current) => {
        current.pages[item.url!] = snapshot;
      },
    });
  }

  const digestDue =
    new Date(today).getUTCDay() === MONDAY
      ? state.last_digest !== today
      : state.last_digest !== null &&
        daysBetween(state.last_digest, today) > DIGEST_DAYS;
  const rest = fresh.filter(({ result }) => result.score < threshold);
  if (digestDue && rest.length) {
    const lines = rest.slice(0, DIGEST_SIZE).map(({ event }) => {
      const title = escapeText(truncate(event.title, 80));
      return `- [${title}](<${event.url}>): ${escapeText(describeDeadline(event, today))}`;
    });
    if (rest.length > DIGEST_SIZE)
      lines.push(`…and ${rest.length - DIGEST_SIZE} more`);
    alerts.push({
      message: {
        content: "**Also new this week**",
        embeds: [
          {
            title: "See all events",
            url: config.site.url,
            color: COLOR,
            description: truncate(lines.join("\n"), 4000),
          },
        ],
      },
      keys: rest.map(({ event }) => `new:${event.id}`),
      onSent: (current) => {
        current.last_digest = today;
      },
    });
  }

  // A source that stays down is worth a reminder, but not every day.
  const warnings = input.warnings.filter((warning) => {
    const last = state.sent[`warning:${warning}`];
    return !last || daysBetween(last, today) >= WARNING_DAYS;
  });
  if (warnings.length) {
    const lines = warnings.map(
      (warning) => `- ${escapeText(truncate(warning, 200))}`,
    );
    alerts.push({
      message: { content: ["**Some updates failed**", ...lines].join("\n") },
      keys: warnings.map((warning) => `warning:${warning}`),
    });
  }
  return alerts;
}
