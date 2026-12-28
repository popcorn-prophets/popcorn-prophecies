# Popcorn Prophecies: spec

Finds hackathons, CTFs, and similar contests worth joining, and tells the team in time.

**Success:** no event we would have joined is discovered after its deadline.

## Decisions

- Team tool first. Everything team-specific lives in `config.yml`, so another team can fork and edit it.
- Static site, scheduled GitHub Actions job, and Discord webhook. No server, database, accounts, or LLM.
- TypeScript throughout, Astro for the site, Zod to validate config and data.
- Repo, events, and statuses are public. The webhook URL is an Actions secret.

## Flow

1. **Collect** daily from sources, the watchlist, and team submissions.
2. **Normalize** into one event shape and merge duplicates by URL, then by title and date.
3. **Filter and score** using `config.yml`.
4. **Commit** changed data, **deploy** the site, and **notify** Discord, all in one workflow.

One failing source must not stop the others. Failures are reported to Discord.

## Getting events in

### Watchlist (`data/watchlist.yml`)

Most local events recur yearly, and these are the ones we miss. Each entry has a name, a URL, and optionally the months when registration usually opens. The job:

- reminds us to check when the usual window is near
- alerts when the watched page gains new text, at most once a week

The list starts with the yearly contests we have joined or missed.

### Automated sources

| Source        | Access               | Covers                                                                   |
| ------------- | -------------------- | ------------------------------------------------------------------------ |
| Devpost       | JSON, off by default | Global online. Its terms forbid automated access, so it needs permission |
| CTFtime       | JSON API             | CTFs. For data analysis and mobile apps, not CTFtime clones              |
| Luma          | JSON                 | Global and local meetups                                                 |
| GDG Community | JSON                 | Campus and city chapters                                                 |
| Unstop        | JSON                 | Mostly India; keep online events open to us                              |
| MLH           | HTML                 | Student hackathons                                                       |

Check each source's terms before adding it. Do not scrape HackathonsPH: its terms forbid it. Subscribe to its weekly email and submit good finds instead. Do not scrape Facebook.

### Submissions

A GitHub issue form. Only the title and deadline are required, and the deadline can be "unknown". If the linked page has JSON-LD event data, it fills blank dates, format, and location.

Only issues from members listed in `config.yml`, org members, and collaborators are processed.

## Event

Defined in `src/lib/schema.ts`. Missing values stay unknown and never exclude an event.

An event keeps its first ID, since `data/tracking.yml` refers to it. Values from a teammate win over a source's.

## Filtering and scoring

Settings live in `config.yml`. An event is excluded only when a known fact rules it out:

- its deadline has passed
- its audience or minimum age leaves us out
- it lasts 7 days or less and overlaps an exam week
- it needs travel and `travel` is `exclude`

Everything else gets points for location, topics, prizes, funded travel, and being suggested by a teammate. A local event reaches the alert threshold on its own. Travel only lowers the score, since a strong event can still be worth it.

## Site

- List and calendar, with filters for type, mode, location, and status
- Reason for each score, and a toggle to show excluded events
- Subscribable `.ics` feed of strong matches and events with a status

## Status

`data/tracking.yml` holds `interested`, `registered`, `submitted`, `skipped`, or a result for each event. It is edited on GitHub through a link on each event. The job never writes to it.

## Discord

- **Immediately:** new events at or above the threshold, and watchlist changes
- **Mondays:** everything else that is new
- **Before deadlines:** reminders for interested events and those above the threshold

Sent alerts are recorded so none repeats.

## Milestones

1. **Alerts (done):** config, watchlist, submission form, Devpost, CTFtime, Discord
2. **Site (done):** list, filters, calendar feed, status
3. **Coverage:** Luma, GDG, Unstop, MLH
4. **Results:** export to `_data/events.yml` on the team site

## Not included

Accounts, public submissions, teammate matching, a Discord bot, and LLM extraction.
