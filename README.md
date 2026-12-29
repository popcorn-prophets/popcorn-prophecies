# Popcorn Prophecies

Finds hackathons, CTFs, and other contests worth joining, and tells the team in time.

A daily job collects events, scores them for our team, posts the good ones to Discord, and rebuilds [the site](https://popcorn-prophets.github.io/popcorn-prophecies/).

## Using it

- **Suggest an event:** open an [event issue](https://github.com/popcorn-prophets/popcorn-prophecies/issues/new?template=event.yml). Close it as "not planned" to withdraw it.
- **Set a status:** add the event's ID to `data/tracking.yml`. Interested events get deadline reminders.
- **Follow a yearly event:** add it to `data/watchlist.yml`.
- **Add a calendar to check:** add its iCal URL under `feeds` in `config.yml`.
- **Change scores, exam weeks, topics, or members:** edit `config.yml`.

`data/events.json` and `data/state.json` are written by the job. Don't edit them.

## Setup

1. In the repo settings, set the Pages source to GitHub Actions.
2. Create an issue label named `event`.
3. Add the Discord webhook: `gh secret set DISCORD_WEBHOOK_URL`. Never commit it.
4. Run the Update workflow from the Actions tab.

To use this for another team, fork it, edit `config.yml` and the files in `data/`, and delete the two files the job writes.

## Development

Needs Node.js 22 or later.

```sh
npm install
npm run dev     # site
npm run update  # collect events; prints alerts unless DISCORD_WEBHOOK_URL is set
npm test
npm run check   # types
npm run format
```

The interface uses [shadcn/ui](https://ui.shadcn.com). Add components with `npx shadcn@latest add <name>`.

See the [spec](docs/spec.md) for how it works.
