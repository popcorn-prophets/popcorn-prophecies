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
- alerts when the text of the watched page changes

The list starts with the yearly contests we have joined or missed.

### Automated sources

| Source        | Access   | Covers                                      |
| ------------- | -------- | ------------------------------------------- |
| Devpost       | JSON     | Global online                               |
| CTFtime       | JSON API | CTFs                                        |
| Luma          | JSON     | Global and local meetups                    |
| GDG Community | JSON     | Campus and city chapters                    |
| Unstop        | JSON     | Mostly India; keep online events open to us |
| MLH           | HTML     | Student hackathons                          |

Check each source's terms before adding it. Do not scrape HackathonsPH: its terms forbid it. Subscribe to its weekly email and submit good finds instead. Do not scrape Facebook.

### Submissions

A GitHub issue form with a link or poster, title, deadline, dates, location, and eligibility. Only the link or poster, title, and deadline are required. If the page has JSON-LD or Open Graph data, it fills blank fields.

Only issues from org members and collaborators are processed.

## Event

`id`, `title`, `url`, `source`, `type`, `registration_deadline`, `start`, `end`, `mode`, `location`, `team_size`, `eligibility`, `fee`, `prize`, `topics`

Missing values stay unknown and are shown as unknown. Unknown never excludes an event.

## Config

```yaml
team:
  school: University of the Philippines Visayas
  level: undergraduate
  year: 3
  min_age: 18
  core_size: 3 # one-off teammates can fill larger teams

location:
  base: Iloilo
  timezone: Asia/Manila
  travel: penalize # allow | penalize | exclude

unavailable: # exam weeks; events that overlap are excluded
  # - { name: Finals, start: 2027-05-24, end: 2027-05-30 }

topics:
  prefer: []
  avoid: []

scoring:
  local: 30
  online: 20
  preferred_topic: 20
  has_prize: 10
  travel: -20
  travel_funded: 20
  avoided_topic: -30
  alert_threshold: 40

reminders_days: [7, 1]
```

Travel lowers the score rather than excluding an event, since a strong one can still be worth it.

## Site

- List and calendar, with filters for type, mode, location, and status
- Reason for each score, and a toggle to show excluded events
- Subscribable `.ics` feed of deadlines and event dates

## Status

`data/tracking.yml` holds `interested`, `registered`, `submitted`, `skipped`, or a result for each event. It is edited on GitHub through a link on each event. The job never writes to it.

## Discord

- **Immediately:** new events at or above the threshold, and watchlist changes
- **Weekly:** everything else that is new
- **Before deadlines:** reminders for interested events and those above the threshold

Sent alerts are recorded so none repeats.

## Milestones

1. **Alerts:** config, watchlist, submission form, Devpost, CTFtime, Discord
2. **Site:** list, filters, calendar feed, status
3. **Coverage:** Luma, GDG, Unstop, MLH
4. **Results:** export to `_data/events.yml` on the team site

## Not included

Accounts, public submissions, teammate matching, a Discord bot, and LLM extraction.
